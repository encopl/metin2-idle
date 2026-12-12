# Schemat danych polskiej Wiki Metin2

## Zasady

Każdy rekord zachowuje identyfikator strony, nazwę, URL, ID rewizji, datę rewizji, datę importu i surowe parametry szablonu w `source_fields`. Pola w `normalized` są pochodną tych parametrów i nie zastępują źródła.

Nieznane wartości pozostają `null`. W szczególności listy dropu nie są traktowane jako szansa procentowa, a dane z TMP4 2023 nie są łączone z Wiki PL jako dane oficjalne.

## Mapowanie typów

### Potwory — `Monster/Layout`

- `level`, `grade`, `base_exp`, `race`
- Surowe listy występowania, grup, dropu broni, zbroi i pozostałych przedmiotów
- Flagi odporności i efektów
- `combat.hp`, `attack_min`, `attack_max`, `defense`, `yang_min`, `yang_max` pozostają `null`, dopóki nie zostaną odczytane z wiarygodnego pola źródłowego.

### Przedmioty, bronie i zbroje

- Poziom wymagany, typ, maksymalny poziom ulepszenia
- Zakresy ataku i ataku magicznego według poziomu ulepszenia
- Szybkość ataku i koszty ulepszeń
- Pozostałe pola, np. bonusy, klasy, sloty, poziom przedmiotu i materiały, są zachowane w `source_fields` do dalszego mapowania.

### Umiejętności — `Umiejętność/Layout`

- Klasa, typ, opis źródłowy, czas odnowienia, koszt PE
- Wartości ataku na poziomach umiejętności są zachowane jako pola źródłowe.

### Mapy — `Area/Layout` / `Area/LayoutV2`

- Imperium i opis
- Surowe listy teleportów, metinów, NPC, potworów i żył.

### Questy i NPC

W tej chwili zachowywane są surowe parametry szablonów. Semantyczne mapowanie zależy od zweryfikowania rzeczywistego szablonu tych stron; nie zakładamy, że każda strona w kategorii jest stroną danych.

## Kategorie źródłowe

- Potwory: `Kategoria:Potwory`
- Przedmioty: `Kategoria:Przedmioty`
- Bronie: `Kategoria:Przedmioty/Bronie`
- Zbroje: `Kategoria:Przedmioty/Zbroje`
- Mapy: `Kategoria:Mapa`
- Misje: `Kategoria:Misje`
- Umiejętności: `Kategoria:Umiejętności`
- NPC: `Kategoria:NPC`

Kategorie są sprawdzane na ograniczonej próbce przed uruchomieniem pełnego importu. Pusta kategoria lub brak strony nie może być zastępowany wymyślonym rekordem.
