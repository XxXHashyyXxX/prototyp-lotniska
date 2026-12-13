# Prototyp komputerowy — System zarządzania lotniskiem

Projekt zespołowy z Interfejsów graficznych, część 5.
Zespół: Maciej Dolny, Bastian Haltof, Bartosz Laufer, Jakub Łodej.

## Uruchomienie

- **Plik:** `prototyp.html`. To jeden samodzielny plik: kod, style i fonty są w środku. Nie potrzeba internetu ani serwera.
- **Jak otworzyć:** rozpakuj `prototyp.zip` i kliknij dwukrotnie `prototyp.html` albo przeciągnij go do okna przeglądarki.
- **Przeglądarka:** Google Chrome / Chromium (wersja z ostatnich 2 lat). Firefox i Edge też powinny działać, ale prototyp był sprawdzany w Chrome.
- **Platforma:** dowolna (Windows / Linux / macOS).
- **Ekran:** najlepiej 1920×1080, okno przeglądarki zmaksymalizowane, powiększenie 100%. Okno dyspozytora i telefony same dopasowują skalę do okna. Podczas demonstracji nie trzeba zmieniać jego rozmiaru.
- **Dźwięk (opcjonalnie):** w trybie pracownika przycisk „Odczytaj przez głośnik bramki” czyta komunikat syntezatorem mowy przeglądarki, jeśli jest on dostępny.

### Co użytkownik musi wiedzieć

- Na ekranie startowym wybiera się jeden z trzech trybów: **Dyspozytor**, **Pracownik lotniska** albo **Pasażer**. Pasek u góry ekranu nie należy do testowanego interfejsu. Są na nim przyciski **‹ Zmień tryb** i **↺ Uruchom dzień od nowa**.
- Po uruchomieniu trybu symulowany dzień na lotnisku toczy się sam. Po kilku sekundach zaczynają przychodzić zdarzenia (opisane niżej). Następne zdarzenie czeka, aż użytkownik obsłuży poprzednie (najdłużej ok. 2 minuty), i nigdy nie przerywa otwartego okna ani zmiany próbnej.
- Telefony pracownika i pasażera są symulowane w oknie przeglądarki. Obsługuje się je myszą (kliknięcie = dotknięcie). Obok telefonu jest żółty panel **„Wokół Ciebie”**. Opisuje on, co dzieje się w otoczeniu użytkownika, czego telefon sam nie wie: na przykład że zepsuł się czytnik albo że w danym miejscu nie ma zasięgu.
- Żeby nie czekać na zdarzenia, można je przyspieszyć: w telefonach linkiem „przyspiesz następne zdarzenie ›” w panelu „Wokół Ciebie”, u dyspozytora przez **Pomoc → Symulacja: przyspiesz następne zdarzenie**.
- Dyspozytor przy pierwszym uruchomieniu pokazuje krótki przewodnik (tryb szkoleniowy). Można go pominąć i uruchomić ponownie z **Pomoc → Przewodnik po oknie**.
- Skróty dyspozytora: Ctrl+Z cofnij, Ctrl+Y ponów, Ctrl+H historia zmian, Ctrl+T nowa zmiana próbna, Ctrl+Enter opublikuj, F8 następny konflikt, F5 sprawdź plan, F1 słowniczek pojęć, Ctrl+F szukaj.
- Dane są przykładowe. Funkcje, których prototyp jeszcze nie obsługuje (np. import rozkładu, druk), wyświetlają o tym komunikat.

## Informacja dla użytkownika

Testujesz prototyp systemu do zarządzania lotniskiem. Na lotnisku często brakuje nie samej informacji, ale tego, żeby dotarła ona do właściwej osoby we właściwym momencie. Na przykład opóźniony samolot blokuje stanowisko, bramka się zmienia, a pasażer albo pracownik przy bramce dowiaduje się o tym za późno.

System ma trzy tryby, które korzystają z tych samych danych:

- **Dyspozytor:** program na komputerze w centrum operacyjnym. Dyspozytor układa plan dnia, czyli przydziela samolotom stanowiska postojowe i bramki, i reaguje na opóźnienia i konflikty. To narzędzie dla przeszkolonych osób, dlatego ma tryb szkoleniowy z przewodnikiem i podpowiedziami.
- **Pracownik lotniska:** aplikacja na służbowy telefon lub tablet. Pokazuje pracownikowi jego zadania i informuje go o zmianach. Pracownik często używa jej w ruchu, w hałasie i w rękawicach.
- **Pasażer:** aplikacja mobilna z informacją o locie, zmianach i drodze do bramki.

Wybierz tryb i reaguj na to, co się dzieje, tak jak zrobiłaby to osoba w tej roli. Postaraj się myśleć na głos, czyli mówić, czego szukasz, co widzisz i czego się spodziewasz. Testujemy interfejs, nie Ciebie.

### Najważniejsze pojęcia (tryb dyspozytora)

- **Stanowisko postojowe (St.):** miejsce na płycie, na którym stoi samolot. W planie dnia każdy wiersz to jedno stanowisko.
- **Kategoria stanowiska / samolotu (C, D, E):** określa, jak duży samolot się zmieści. C: rozpiętość skrzydeł do 36 m (A320, B737). D: do 52 m (B767). E: do 65 m (B787, B777).
- **Bramka:** wyjście w terminalu, przez które pasażerowie wchodzą na pokład. Zmiana stanowiska może oznaczać zmianę bramki.
- **Przydział:** przypisanie lotu do stanowiska i bramki na określony czas (prostokąt na osi czasu).
- **Konflikt:** przydział, który narusza ograniczenie. Może to być: dwa samoloty naraz, przerwa krótsza niż 25 min, za mała kategoria stanowiska albo wyłączone stanowisko. Konflikt jest oznaczony na czerwono.
- **Zmiana próbna:** tryb „co się stanie, jeśli…”. Zmiany widzi tylko dyspozytor, dopóki nie kliknie „Zatwierdź i opublikuj”. Tryb jest oznaczony przerywaną pomarańczową ramką.
- **Publikacja zmian:** wysłanie zmian do pracowników i pasażerów.
- **Potwierdzenie odbioru:** pracownik jawnie potwierdza zmianę. Dyspozytor widzi, kto jeszcze nie potwierdził.

## Przebieg symulowanego dnia (dla prowadzącego i oceniających)

Zdarzenia odpowiadają scenariuszom użycia z testów prototypu papierowego. Teraz pojawiają się same w trakcie pracy z aplikacją, a nie jako karty zadań.

**Dyspozytor** (start 08:50, plan bez konfliktów):
1. Komunikat przewoźnika: **LO 3921 z Frankfurtu opóźniony o 40 min**. Pojawia się pasek zdarzenia i konflikt na stanowisku 12 z lotem LO 3923. Dyspozytor może przeplanować w zmianie próbnej i opublikować zmianę. Potem widać, jak napływają potwierdzenia pracowników.
2. Komunikat przewoźnika: **PS 0841 poleci samolotem B767**. Na stanowisku 14 (kat. C) powstaje konflikt kategorii. W trybie szkoleniowym samo otwiera się okno wyjaśnienia z propozycjami rozwiązań, które można zastosować, cofnąć (Ctrl+Z) i opublikować.
3. Drugi dyspozytor (J. Zieliński) przenosi **LO 3921 z bramki 5 na bramkę 2**.
4. Przychodzi zgłoszenie od pracownika: **przy bramce 2 nie działa czytnik kart pokładowych**. Ze zgłoszenia można przejść do historii zmian, podejrzeć skutki i cofnąć przeniesienie. Jeden pracownik (M. Wiśniewski, obsługa płyty) nie potwierdza zmiany. Można mu wysłać przypomnienie albo do niego zadzwonić.

**Pracownik lotniska** (Jan Kowalski, obsługa bramki, start 10:00):
1. Przychodzi pełnoekranowe powiadomienie o **zmianie bramki LO 3921: 5 → 2**, z wibracją powtarzaną aż do potwierdzenia. Po potwierdzeniu w szczegółach lotu jest gotowy komunikat dla pasażerów w 4 językach. Można go pokazać na ekranie albo odczytać przez głośnik.
2. W panelu „Wokół Ciebie” pojawia się informacja: **przy bramce 2 przestał działać czytnik kart pokładowych**.
3. Pracownik idzie do rękawu i **traci zasięg**. Zgłoszenie wysłane bez zasięgu czeka na sieć i wysyła się samo. Telefon daje znać wibracją, kiedy dyspozytor odczyta zgłoszenie.

**Pasażer** (pasażerka lotu LO 3921, siedzi w kawiarni za kontrolą bezpieczeństwa, start 10:01):
1. Po kilku sekundach na ekranie blokady pojawia się **powiadomienie o zmianie bramki** (5 → 2) z czasem do wejścia na pokład i czasem dojścia. Jeśli aplikacja jest otwarta, powiadomienie wyświetla się jako baner w aplikacji.
2. W aplikacji widać ekran „Mój lot” (czy zdążę, do kiedy wyjść, wyjaśnienie, czym jest boarding) i „Droga do bramki” (schemat i kroki).

## Zmiany względem prototypu niskiej wierności (wnioski z części 4)

Tryby pracownika i pasażera działają tak samo jak w Figmie, dopracowaliśmy tylko warstwę wizualną. Uzupełniliśmy też brakujący ekran „Mój lot” pasażera. W trybie dyspozytora wprowadziliśmy wnioski z testów:

1. **Rozbudowany tryb szkoleniowy** (przełącznik na pasku tytułu, domyślnie włączony):
   - krótki przewodnik po oknie przy pierwszym uruchomieniu,
   - wskazanie pierwszego kroku przy zdarzeniu („Zacznij tutaj”),
   - wyróżnienie następnej sugerowanej akcji (niebieski pierścień i dymek),
   - kreator „krok po kroku” w zmianie próbnej (wariant B z części 3 jako pomoc),
   - automatyczne wyjaśnianie nowych konfliktów.
   Po wyłączeniu trybu szkoleniowego pomoce znikają.
2. **Czytelniejsza hierarchia okna głównego:**
   - zdarzenie do obsłużenia ma własny pasek z jednym głównym przyciskiem,
   - filtry są zwinięte,
   - kategoria stanowiska jest widoczna przy każdym wierszu,
   - prawy panel ma kolejność konflikty → potwierdzenia → zgłoszenia.
3. **Objaśnienia pojęć:** dymki po najechaniu myszą (tryb szkoleniowy), słowniczek pod F1 i objaśnienia na ekranie startowym.
4. **Przenoszenie lotu:** po kliknięciu lotu pojawia się lista stanowisk z informacją, czy dane stanowisko spowoduje konflikt albo zmianę bramki. Działa też przeciąganie lotu.

## Pliki

- `prototyp.html` — prototyp (do uruchomienia).
- `prototyp/` — kod źródłowy (TypeScript + React, Vite). Budowanie: `npm install && npm run build`. Wynik trafia do `prototyp/dist/index.html`.
- `prototyp.zip` — `prototyp.html` i ta instrukcja w jednym archiwum.
