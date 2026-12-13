// Objaśnienia pojęć branżowych — wniosek z testów (cz. 4, pkt 5.1 i 5.4).
// Używane w dymkach (tryb szkoleniowy), w słowniczku (Pomoc → F1) i na ekranie startowym.

export interface GlossaryEntry {
  term: string;
  text: string;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  stanowisko: {
    term: 'Stanowisko postojowe (St.)',
    text: 'Miejsce na płycie lotniska, na którym stoi samolot między przylotem a odlotem. W planie dnia każdy wiersz to jedno stanowisko.',
  },
  kategoria: {
    term: 'Kategoria stanowiska / samolotu (C, D, E)',
    text: 'Określa, jak duży samolot zmieści się na stanowisku. C — rozpiętość skrzydeł do 36 m (np. A320, B737), D — do 52 m (np. B767), E — do 65 m (np. B787, B777). Samolot kategorii D nie zmieści się na stanowisku kategorii C.',
  },
  bramka: {
    term: 'Bramka (gate)',
    text: 'Wyjście w terminalu, przez które pasażerowie wchodzą na pokład. Każde stanowisko jest obsługiwane z jednej lub dwóch bramek, więc zmiana stanowiska może oznaczać zmianę bramki.',
  },
  przydzial: {
    term: 'Przydział',
    text: 'Przypisanie lotu do stanowiska i bramki na określony czas. Prostokąt na osi czasu to jeden przydział.',
  },
  konflikt: {
    term: 'Konflikt',
    text: 'Przydział, który narusza ograniczenie: dwa samoloty na jednym stanowisku w tym samym czasie, za krótka przerwa między nimi, za mała kategoria stanowiska albo wyłączone stanowisko. Oznaczony na czerwono.',
  },
  przerwa: {
    term: 'Minimalna przerwa (25 min)',
    text: 'Najkrótszy czas między odjazdem jednego samolotu ze stanowiska a przyjazdem następnego — potrzebny na odholowanie, sprzątanie płyty i podstawienie sprzętu.',
  },
  proba: {
    term: 'Zmiana próbna',
    text: 'Tryb „co się stanie, jeśli…”. Zmiany widzisz tylko Ty; plan obowiązujący się nie zmienia, dopóki nie klikniesz „Zatwierdź i opublikuj”. Oznaczona przerywaną pomarańczową ramką.',
  },
  publikacja: {
    term: 'Publikacja zmian',
    text: 'Wysłanie zmian do pracowników (pełnoekranowe powiadomienie na telefonie służbowym) i pasażerów (aplikacja, tablica). Dopóki zmiana nie jest opublikowana, nikt poza dyspozytorem jej nie zna.',
  },
  potwierdzenie: {
    term: 'Potwierdzenie odbioru',
    text: 'Każdy pracownik, którego dotyczy zmiana, musi ją jawnie potwierdzić przyciskiem „POTWIERDZAM”. Dyspozytor widzi, kto potwierdził, a komu trzeba przypomnieć lub zadzwonić.',
  },
  schengen: {
    term: 'Schengen / non-Schengen',
    text: 'Loty do krajów strefy Schengen odprawia się bez kontroli paszportowej; loty spoza strefy (np. Dubaj, Dublin, Londyn) wymagają bramki w strefie non-Schengen.',
  },
  boarding: {
    term: 'Boarding (wejście na pokład)',
    text: 'Moment, w którym przy bramce pokazuje się kartę pokładową i wchodzi do samolotu.',
  },
};
