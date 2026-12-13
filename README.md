# Prototyp komputerowy — System zarządzania lotniskiem

Projekt zespołowy z Interfejsów graficznych, część 5.
Zespół: Maciej Dolny, Bastian Haltof, Bartosz Laufer, Jakub Łodej.

## Uruchomienie

- **Plik:** `prototyp.html` (jeden samodzielny plik: kod, style i fonty są w środku; nie potrzeba internetu ani serwera).
- **Jak otworzyć:** rozpakuj `prototyp.zip` i kliknij dwukrotnie `prototyp.html` albo przeciągnij go do okna przeglądarki.
- **Przeglądarka:** Google Chrome / Chromium (wersja z ostatnich 2 lat). Działa też w Firefoksie i Edge, ale prototyp był sprawdzany w Chrome.
- **Platforma:** dowolna (Windows / Linux / macOS).
- **Ekran:** najlepiej 1920×1080, okno przeglądarki zmaksymalizowane, powiększenie 100%. Okno dyspozytora i telefony same dopasowują skalę do okna przeglądarki; podczas demonstracji nie trzeba zmieniać rozmiaru okna.
- Dźwięk (opcjonalnie): w zadaniu 4 przycisk „Odczytaj przez głośnik bramki” czyta komunikat syntezatorem mowy przeglądarki, jeśli jest dostępny.

### Co użytkownik musi wiedzieć

- Na ekranie startowym jest informacja dla użytkownika i lista 6 zadań. Każde zadanie zaczyna się od żółtej karty zadania i przycisku **Rozpocznij**.
- Pasek u góry ekranu nie należy do testowanego interfejsu. Są na nim przyciski: **‹ Menu**, **Pokaż kartę zadania**, **Zacznij od nowa** i **Gotowe — zakończ zadanie**.
- Telefony pracownika i pasażera są symulowane w oknie przeglądarki. Obsługuje się je myszą (kliknięcie = dotknięcie).
- Interfejs dyspozytora przy pierwszym uruchomieniu pokazuje krótki przewodnik (tryb szkoleniowy). Można go pominąć i uruchomić ponownie z menu **Pomoc → Przewodnik po oknie**.
- Skróty dyspozytora: Ctrl+Z cofnij, Ctrl+Y ponów, Ctrl+H historia zmian, Ctrl+T nowa zmiana próbna, Ctrl+Enter opublikuj, F8 następny konflikt, F5 sprawdź plan, F1 słowniczek pojęć, Ctrl+F szukaj.
- Dane są przykładowe. Funkcje spoza zadań (np. import rozkładu, druk) wyświetlają komunikat „niedostępne w prototypie”.
- Każdy interfejs ma też **tryb swobodny** (link pod zadaniami), w którym można go oglądać bez karty zadania, np. podczas analizy heurystycznej.

## Informacja dla użytkownika

Testujesz prototyp systemu do zarządzania lotniskiem. Na lotnisku często brakuje nie samej informacji, ale tego, żeby dotarła ona do właściwej osoby we właściwym momencie. Na przykład opóźniony samolot blokuje stanowisko, bramka się zmienia, a pasażer albo pracownik przy bramce dowiaduje się o tym za późno.

System ma trzy interfejsy, które korzystają z tych samych danych:

- **Dyspozytor:** program na komputerze w centrum operacyjnym. Dyspozytor układa plan dnia, czyli przydziela samolotom stanowiska postojowe i bramki, i reaguje na opóźnienia i konflikty. To narzędzie dla przeszkolonych osób, dlatego ma tryb szkoleniowy z przewodnikiem i podpowiedziami.
- **Pracownik lotniska:** aplikacja na służbowy telefon lub tablet. Pokazuje pracownikowi jego zadania i informuje go o zmianach. Pracownik często używa jej w ruchu, w hałasie i w rękawicach.
- **Pasażer / osoba odbierająca:** aplikacja mobilna z informacją o locie, zmianach i drodze do bramki.

Dostaniesz kilka zadań na kartach. Każda karta mówi, kim w danym zadaniu jesteś. Postaraj się myśleć na głos, czyli mówić, czego szukasz, co widzisz i czego się spodziewasz. Testujemy interfejs, nie Ciebie. Kiedy uznasz, że zadanie jest wykonane, powiedz „gotowe”.

### Najważniejsze pojęcia (interfejs dyspozytora)

- **Stanowisko postojowe (St.):** miejsce na płycie, na którym stoi samolot. W planie dnia każdy wiersz to jedno stanowisko.
- **Kategoria stanowiska / samolotu (C, D, E):** jak duży samolot się zmieści. C: rozpiętość skrzydeł do 36 m (A320, B737), D: do 52 m (B767), E: do 65 m (B787, B777).
- **Bramka:** wyjście w terminalu, przez które pasażerowie wchodzą na pokład. Zmiana stanowiska może oznaczać zmianę bramki.
- **Przydział:** przypisanie lotu do stanowiska i bramki na określony czas (prostokąt na osi czasu).
- **Konflikt:** przydział, który narusza ograniczenie: dwa samoloty naraz, przerwa krótsza niż 25 min, za mała kategoria albo wyłączone stanowisko. Konflikt jest oznaczony na czerwono.
- **Zmiana próbna:** tryb „co się stanie, jeśli…”. Zmiany widzi tylko dyspozytor, dopóki nie kliknie „Zatwierdź i opublikuj”. Tryb jest oznaczony przerywaną pomarańczową ramką.
- **Publikacja zmian:** wysłanie zmian do pracowników i pasażerów.
- **Potwierdzenie odbioru:** pracownik jawnie potwierdza zmianę. Dyspozytor widzi, kto jeszcze nie potwierdził.

## Zadania

| Nr | Rola | Treść |
|---|---|---|
| 1 | Dyspozytor | Lot LO 3921 z Frankfurtu jest opóźniony o 40 minut. Zadbaj o to, żeby w planie stanowisk nie było konfliktów, i opublikuj zmiany. |
| 2 | Dyspozytor w trakcie szkolenia | Na stanowisku 14 pojawił się konflikt. Dowiedz się, z czego wynika, rozwiąż go i opublikuj zmiany. |
| 3 | Dyspozytor | Przy bramce 2 zepsuł się czytnik kart pokładowych. Przywróć lot LO 3921 na bramkę 5 i upewnij się, że wszyscy pracownicy o tym wiedzą. |
| 4 | Pracownik obsługi bramki (tablet) | Przygotowujesz boarding przy bramce 5. Zareaguj na to, co pokaże urządzenie, i przekaż pasażerom informację — także po angielsku. |
| 5 | Pracownik obsługi bramki (telefon) | Przy Twojej bramce przestał działać czytnik kart pokładowych. Zgłoś to dyspozytorowi. |
| 6 | Pasażerka, lata rzadko | Lecisz LO 3921 do Frankfurtu. Siedzisz w kawiarni za kontrolą bezpieczeństwa. Sprawdź, czy zdążysz jeszcze kupić prezent, i dowiedz się, jak dojść do bramki. |

## Zmiany względem prototypu niskiej wierności (wnioski z części 4)

Interfejsy pracownika i pasażera mają takie samo działanie jak w Figmie, dopracowaliśmy tylko warstwę wizualną. W interfejsie dyspozytora wprowadziliśmy wnioski z testów:

1. **Rozbudowany tryb szkoleniowy** (przełącznik na pasku tytułu, domyślnie włączony):
   - krótki przewodnik po oknie głównym przy pierwszym uruchomieniu (5 kroków, menu Pomoc),
   - wskazanie pierwszego kroku przy alercie („Zacznij tutaj” przy „Przeplanuj w zmianie próbnej”),
   - wyróżnienie następnej sugerowanej akcji (niebieski pierścień i dymek) na każdym etapie: przeniesienie lotu, usunięcie kroku z nowym konfliktem, zatwierdzenie, publikacja, przypomnienie / telefon do pracownika,
   - kreator „krok po kroku” w zmianie próbnej (wariant B z części 3 zostawiony jako pomoc szkoleniowa),
   - automatyczne wyjaśnianie nowych konfliktów, jak wcześniej.
   Po wyłączeniu trybu pomoce znikają i nie spowalniają doświadczonego dyspozytora.
2. **Czytelniejsza hierarchia okna głównego:** zdarzenie do obsłużenia ma własny pasek z jednym głównym przyciskiem. Filtry są zwinięte. Kategoria stanowiska jest zawsze widoczna przy wierszu. Prawy panel ma kolejność: konflikty → potwierdzenia → zgłoszenia. Gdy nie ma zdarzeń, pasek mówi „Spokojnie”.
3. **Objaśnienia pojęć:** pojęcia branżowe są podkreślone kropkami i po najechaniu myszą pokazują objaśnienie (w trybie szkoleniowym). Słowniczek jest pod F1. Pojęcia są też objaśnione na ekranie startowym i w tej instrukcji.
4. **Przenoszenie lotu:** po kliknięciu lotu pojawia się lista stanowisk. Przy każdym stanowisku widać, czy powoduje konflikt i czy zmienia bramkę. Działa też przeciąganie lotu na inny wiersz.

## Pliki

- `prototyp.html` — prototyp (do uruchomienia).
- `prototyp/` — kod źródłowy (TypeScript + React, Vite). Budowanie: `npm install && npm run build`; wynik trafia do `prototyp/dist/index.html`.
- `prototyp.zip` — `prototyp.html` i ta instrukcja w jednym archiwum.
