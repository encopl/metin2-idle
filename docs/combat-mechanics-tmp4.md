# Mechaniki walki – audyt TMP4

Ten dokument rozdziela reguły potwierdzone w kodzie serwera TMP4 od uproszczeń autorskiego silnika Idle.

## Reguły potwierdzone w kodzie serwera

Źródła:
- `src/game/src/char_battle.cpp`
- `src/game/src/battle.cpp`
- `src/game/src/constants.cpp`
- `gamefiles/conf/mob_proto.txt` oraz `item_proto.txt`

### Cios krytyczny

Serwer przelicza surowe punkty `APPLY_CRITICAL_PCT` na szansę:
- dla wartości poniżej 10: połowa wartości (część całkowita),
- dla wartości co najmniej 10: `5 + floor((wartość - 10) / 4)`.

Udany cios krytyczny mnoży obrażenia przez 2. Silnik Idle stosuje to przeliczenie do bonusu z ekwipunku. Bazowa szansa i dodatkowy wpływ punktów umiejętności pozostają elementami autorskiego balansu Idle.

### Przebicie

`APPLY_PENETRATE_PCT` korzysta z takiego samego przeliczenia surowych punktów na szansę jak krytyk. W kodzie serwera udane przebicie dodaje obronę celu do obrażeń, co w uproszczonym modelu Idle odpowiada pominięciu obrony celu. Przebicie może wystąpić przy atakach melee, range i magic.

### Blok i unik

- `APPLY_BLOCK` zatrzymuje zwykły atak wręcz (`DAMAGE_TYPE_NORMAL`).
- `APPLY_DODGE` zatrzymuje zwykły atak dystansowy (`DAMAGE_TYPE_NORMAL_RANGE`).
- Te dwa sprawdzenia nie są wykonywane w tej gałęzi dla ataków magicznych ani ataków umiejętności.

W prototypie Idle blok dotyczy zwykłych ataków potworów wręcz, a unik zwykłych ataków potworów typu RANGE.

### Typy ataków potworów

Kod serwera kieruje `MELEE`, `POWER`, `TANKER`, `SUPER_POWER` i `SUPER_TANKER` do ataku wręcz. `RANGE` wykonuje zwykły atak dystansowy, a `MAGIC` atak magiczny. Typ `SPECIAL` nie ma standardowej gałęzi ataku w tym przełączniku; w Idle nie wykonuje standardowego ataku.

### Odporności na broń

Serwer sprawdza subtype założonej broni atakującego i odpowiednią odporność celu:
- `WEAPON_SWORD` → `RESIST_SWORD`
- `WEAPON_TWO_HANDED` → `RESIST_TWOHAND`
- `WEAPON_DAGGER` → `RESIST_DAGGER`
- `WEAPON_BELL` → `RESIST_BELL`
- `WEAPON_FAN` → `RESIST_FAN`
- `WEAPON_BOW` → `RESIST_BOW`

Idle odczytuje subtype założonej broni z prototypu przedmiotu i stosuje odpowiadającą odporność potwora do fizycznych obrażeń postaci.

### Odporność na ataki dystansowe i magiczne

Kod serwera stosuje `RESIST_BOW` do zwykłego ataku dystansowego oraz `RESIST_MAGIC` do ataku magicznego. W Idle odpowiednio obsługują to bonusy wyposażenia `APPLY_RESIST_BOW` i `APPLY_RESIST_MAGIC`. Odporności żywiołowe ognia, wiatru i błyskawic są rozliczane oddzielnie.

## Uproszczenia i ograniczenia Idle

- Pętla walki działa w sekundowych krokach z autorskim czasem ataku gracza i potwora; nie odtwarza pełnego serwerowego timingu ani wszystkich modyfikatorów szybkości.
- Obrażenia bazowe, bazowa szansa krytyczna, progres umiejętności, regeneracja i nagrody Idle są nadal balansem prototypu.
- W pełni niezaimportowane modyfikatory serwera, premie eventowe, statusy i mechaniki zależne od konkretnej konfiguracji serwera nie są dopowiadane.
- Dane prototypów pochodzą z repozytorium TMP4 2023-08-05. To nie jest oficjalny dump Gameforge PL.

Wartości niepotwierdzone pozostają niezaimplementowane zamiast być zgadywane.


### Enchanty potworów: trucizna i ogłuszenie

Serwer nakłada efekty zwykłego ataku przez `NormalAttackAffect`:
- trucizna: szansa z punktów `POISON_PCT`; przy różnicy poziomów atakujący niżej od ofiary używana jest tabela korekty `[100, 90, 80, 70, 50, 30, 10, 5, 0]` dla różnicy 0–8+;
- ogłuszenie: szansa z `STUN_PCT`, czas 2 sekundy dla ataku potwora;
- spowolnienie: `SLOW_PCT`, redukcja szybkości ruchu o 30 przez 20 sekund.

Trucizna na postaci gracza zadaje 10 ticków co 3 sekundy; dla postaci bazowa stawka to 50/1000 maksymalnego HP na tick (5% maksymalnego HP). `APPLY_POISON_REDUCE` odejmuje punkty od stawki. Idle odwzorowuje truciznę, korektę poziomu, redukcję trucizny i ogłuszenie. Spowolnienie ruchu nie zmienia tempa walki Idle, więc pozostaje bez wpływu na symulację.


### Magiczne ataki potworów

Dla ataków typu `MAGIC` silnik wykorzystuje również enchanty `critical` i `penetrate` z prototypu. Surowe punkty są przeliczane tą samą formułą co bonusy postaci; krytyk podwaja obrażenia, a przebicie dodaje obronę fizyczną celu do obrażeń. Ataki zwykłe `MELEE` i `RANGE` pozostają osobnymi gałęziami, w których serwer obsługuje blok/unik, a nie ten test krytyka/przebicia.


### Bonus ogłuszenia postaci

`APPLY_STUN_PCT` z wyposażenia zwiększa szansę ogłuszenia przeciwnika przy zwykłym ataku oraz podczas walki z bossem. Dla umiejętności, których opis wskazuje ogłuszenie, bonus z ekwipunku sumuje się z autorską bazową szansą umiejętności Idle. Wartość bonusu z item_proto jest traktowana jako bezpośrednia szansa procentowa, zgodnie z punktami `POINT_STUN_PCT`.
