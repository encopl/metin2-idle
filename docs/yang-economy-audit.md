# Audyt ekonomii Yang – Metin2 Idle

## Zakres

Audyt obejmuje aktualne dane `proto_mobs.json`, `bosses.json` oraz formuły nagród i ulepszania w silniku. Snapshot prototypów pochodzi z TMP4 2023-08-05 i nie jest oficjalnym dumpem Gameforge PL. Wartości źródłowe są zachowane; poniższe obliczenia nie zmieniają ich ani nie wprowadzają nowych stawek.

## Zwykłe polowanie

- Nagroda za zabicie jest losowana równomiernie i z obu końców zakresu włącznie: `goldMin..goldMax` z wybranego rekordu potwora.
- Gdy postać ma co najmniej 20 poziomów przewagi (Wieża Demonów: 16), nie dostaje EXP ani przedmiotów z dropu, ale Yang nadal jest przyznawany. To istniejąca, jawnie testowana reguła gry.
- Bestiariusz pozwala rozpocząć zwykłe polowanie tylko na potwory, których ranga nie jest `BOSS` ani `KING`. Bossowie i królowie korzystają z osobnego systemu walk.
- Wśród aktualnie wybieralnych, kompletnych celów najwyższe zakresy Yang ma Dowódca Yonghan (poziom 93: 41 500–67 250) oraz Dowódca Huashin (poziom 88: 31 200–46 800). Nie znaleziono w tej puli niskopoziomowego celu z porównywalną nagrodą.
- Wartości takie jak 50 000 Yang dla Pirata Tanaki i 23 400 000–35 100 000 dla Berana-Setaou należą do rekordów rangi BOSS/KING; nie można wybrać ich jako zwykłego celu polowania.

## Bossowie

- Nagroda jest stałą wartością `boss.yang` z rekordu bossa, a nie ponownym losowaniem zakresu mob_proto.
- Ten sam boss otrzymuje 30-minutowy cooldown po pokonaniu; postać może walczyć tylko z jednym bossem naraz.
- Wszystkie 626 rekordów bossów mają dokładnie dopasowany VNUM w `proto_mobs.json`; poziom, HP, minimalny/maksymalny atak, obrona i EXP są zgodne z prototypem. Yang bossa jest równy zaokrąglonemu w dół środkowi zakresu `goldMin..goldMax`.
- Najwyższa nagroda w aktualnym katalogu to Beran-Setaou: 29 250 000 Yang. Jest to środek zakresu 23 400 000–35 100 000 z odpowiadającego mu prototypu. Źródło rekordu bossa: polska Wiki Metin2.
- Po odfiltrowaniu rekordów bez użytecznej nazwy i celów `COWARD` kolejna najwyższa stała nagroda to Silna Lodowa Wiedźma (1 070 000), następnie Lodowa Wiedźma (535 000). Dalej: Generał Yonghan (185 625), Generał Huashin (148 500) i Władca Duchów Drzew (91 500). Pirat Tanaka (50 000) jest wykluczony z walk solo przez flagę `COWARD`; nie jest źródłem farmy.
- Beran daje około 27,3 raza więcej Yang niż kolejny boss (Silna Lodowa Wiedźma). Przy 30-minutowym cooldownie liczonym od zwycięstwa matematyczny pułap wynosi 58 500 000 Yang/h tylko przy natychmiastowym zwycięstwie. Dla walki trwającej `T` minut maksymalna częstotliwość to `60 / (30 + T)` zwycięstw/h, a przychód `29 250 000 × 60 / (30 + T)` Yang/h. To przychód brutto ze źródłowego Yang, bez dropów, kosztów i czasu przygotowania.
- Wszystkie 626 rekordów bossów mają kompletny zakres `goldMin..goldMax`; ich `bosses.json.yang` jest równy `floor((goldMin + goldMax) / 2)`. Walidator builda sprawdza teraz tę zgodność dla każdego bossa, nie tylko Berana.

## Wyprawy – autorski balans Idle

Wyprawy przyznają Yang według wzoru:

`floor(minutes × (3 + level) × difficultyMultiplier)`

Mnożniki trudności: normalna 1, trudna 1,25, elitarna 1,5. Przykład dla postaci poziomu 100 i wyprawy trwającej godzinę: 6 180 / 7 725 / 9 270 Yang. Są to wartości autorskie Idle, nie dane z serwera Metin2.

## Ulepszanie +0–+9 – autorski balans Idle

Aktualny `refine_recipes.json` ma status `no_verified_refine_proto` i celowo nie zawiera wymyślonych receptur. Gdy nie ma zweryfikowanego `refineSet`, gra używa jawnej tabeli Idle: szansa maleje od 90% (+0→+1) do 20% (+8→+9), a koszt pojedynczej próby rośnie od 1 000 do 200 000 Yang.

- Suma kosztów wykonania wszystkich dziewięciu prób po jednej: 478 500 Yang.
- Przy zachowaniu przedmiotu po porażce i ponawianiu każdej próby do skutku, teoretyczny oczekiwany koszt samych Yang wynosi około 1 742 088.
- Niepowodzenie w tym wariancie nie niszczy ani nie obniża przedmiotu.
- Te wyliczenia dotyczą wyłącznie fallbacku Idle; nie należy ich traktować jako oficjalnych kosztów ani szans TMP4.

## Bezpieczne naliczanie salda
- Nagrody za zwykłe potwory, bossów i wyprawy korzystają ze wspólnej funkcji bezpiecznego dodawania Yang.
- Saldo jest nieujemną liczbą całkowitą i nie przekracza `Number.MAX_SAFE_INTEGER`; niepoprawne historyczne saldo jest normalizowane do zera przed dodaniem nagrody.
- Losowanie zakresu Yang odrzuca niebezpieczną szerokość zakresu, aby nie tworzyć nieprecyzyjnych wartości JavaScript. Normalne zakresy z prototypów pozostają bez zmian.

## Wnioski

1. Nie wykryto prostego farmienia wielomilionowego Yang przez zwykłe cele polowania: najbardziej odstające rekordy są oznaczone jako BOSS/KING i wyłączone z wyboru zwykłego celu.
2. Beran-Setaou ma bardzo dużą nagrodę, ale pochodzi ona z danych źródłowych i podlega cooldownowi 30 minut. Nie zmieniono jej arbitralnie.
3. Wyprawy są znacznie mniejszym, przewidywalnym źródłem Yang niż pokonanie najdroższych bossów; ich wzór pozostaje autorskim balansem.
4. Największym potencjalnym źródłem przyszłego rozjazdu ekonomii jest dodanie kolejnych receptur, usług lub nagród bez równoległego audytu źródeł Yang. Przy obecnym pustym imporcie `refine_proto` nie należy dopisywać fikcyjnych materiałów.

## Powiązane reguły

- `docs/drop-mechanics-tmp4.md` – semantyka i ograniczenia tabel dropu.
- `docs/refinement-audit-tmp4.md` – łańcuchy ulepszania i brak źródłowych receptur.
- `docs/expedition-rewards.md` – nagrody wypraw.
