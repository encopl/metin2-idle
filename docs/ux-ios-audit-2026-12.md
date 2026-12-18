# Stones Chronicles — audyt UX Safari/iOS (18.12.2026)

## Metoda

Strona diagnostyczna `ux-check.html` (wdrożona razem z grą: `https://encopl.github.io/metin2-idle/ux-check.html`) otwiera grę w ramkach 320 / 375 / 390 / 430 px. Następnie przełącza wszystkie 10 zakładek i dla każdej sprawdza:

- przewijanie poziome strony i elementy wystające poza ekran,
- tekst mniejszy niż 10 px,
- cele dotyku niższe niż 32 px,
- pola formularza mniejsze niż 16 px (Safari na iOS powiększa wtedy stronę przy fokusie).

Uruchomiono ją w przeglądarce Chromium w chmurze na postaci testowej (poz. 8). Nie zastępuje to testu na fizycznym iPhonie: pasek adresu, safe area i tryb PWA trzeba sprawdzić ręcznie.

## Wyniki przed poprawkami

| Problem | Gdzie | Szerokości |
|---|---|---|
| Przewijanie poziome +15 px | wszystkie zakładki | 320 px (`body{min-width:320px}` + pasek przewijania) |
| Tekst 8–9 px (17–92 elementy na zakładkę) | nagłówek, zakładki, stopka, etykiety statystyk, HP przeciwnika | wszystkie |
| Pola wyboru 12–13 px → zoom w Safari | Wyprawy (3 listy), Wieża (lista) | wszystkie |
| Listy wyboru 19 px wysokości | Wyprawy | wszystkie |
| Linki „Otwórz źródło Wiki” 14 px wysokości | Bestiariusz, Świat, Biolog | wszystkie |
| Przycisk „Odbierz nagrodę” 29 px | Questy | wszystkie |
| Pola zaznaczenia 13 px | Ekwipunek (sprzedaż łupów) | wszystkie |

Elementów wystających poza ekran (np. uciętych przycisków) nie wykryto przy żadnej szerokości.

## Poprawki (`src/style.css`)

- Usunięto `min-width:320px` z `body`, dodano `overflow-x:clip` na kontenerze aplikacji i `min-height:100dvh` (pasek Safari), `text-size-adjust:100%`.
- Minimalny rozmiar tekstu 10 px: etykiety, statusy, HP przeciwnika, stopka.
- Zakładki: siatka 5 × 2 zamiast 7 + 3, podpisy 10 px, wysokość 52 px.
- Pola formularza i listy: 16 px, wysokość ≥ 40 px. Pola zaznaczenia 22 px.
- Linki do Wiki: obszar dotyku 36 px. Przyciski główne i pomocnicze: ≥ 40 px.
- Długie teksty w kartach łamią się zamiast rozpychać układ.

Test `src/game/uxCss.test.ts` pilnuje tych reguł.

## Do sprawdzenia ręcznie na iPhonie

1. Tryb PWA (ekran początkowy): safe area u góry i u dołu, brak białego paska.
2. Zamknięcie aplikacji podczas walki i powrót: komunikat o postępie offline.
3. Klawiatura przy polu nazwy postaci i nazwie wyprawy: brak powiększenia strony.
