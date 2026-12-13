import React, { useState } from 'react';
import Dispatcher from './dispatcher/Dispatcher';
import Worker from './worker/Worker';
import Passenger from './passenger/Passenger';
import { GLOSSARY } from './glossary';
import { useFitScale } from './ui';

type Mode = 'dispatcher' | 'worker' | 'passenger';

const MODES: { id: Mode; title: string; device: string; who: string; text: string }[] = [
  {
    id: 'dispatcher',
    title: 'Dyspozytor',
    device: 'aplikacja na komputer',
    who: 'Anna Nowak, centrum operacyjne',
    text: 'Plan dnia: przydział stanowisk postojowych i bramek, reagowanie na opóźnienia i konflikty, publikowanie zmian i kontrola, kto je potwierdził.',
  },
  {
    id: 'worker',
    title: 'Pracownik lotniska',
    device: 'telefon / tablet służbowy',
    who: 'Jan Kowalski, obsługa bramki',
    text: 'Moje zadania na zmianie, powiadomienia o zmianach do potwierdzenia, komunikaty dla pasażerów i zgłaszanie problemów — także bez zasięgu.',
  },
  {
    id: 'passenger',
    title: 'Pasażer',
    device: 'aplikacja mobilna',
    who: 'pasażerka lotu LO 3921 do Frankfurtu',
    text: 'Informacja o śledzonym locie, powiadomienia o zmianach (np. bramki), czas do wejścia na pokład i droga do bramki.',
  },
];

export default function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [tourSeen, setTourSeen] = useState(false);
  const [info, setInfo] = useState(false);

  if (!mode) {
    return (
      <div className="home">
        <header>
          <small>Interfejsy graficzne · projekt zespołowy · prototyp komputerowy</small>
          <h1>System zarządzania lotniskiem</h1>
          <p className="muted">Zespół: Maciej Dolny, Bastian Haltof, Bartosz Laufer, Jakub Łodej</p>
        </header>
        <div className="home-modes">
          {MODES.map((m) => (
            <button
              key={m.id}
              className="modecard"
              onClick={() => {
                setRunKey(Date.now());
                setMode(m.id);
              }}
            >
              <span className={'modeicon ' + m.id}>{m.id === 'dispatcher' ? '🖥' : '📱'}</span>
              <small>{m.device}</small>
              <b>{m.title}</b>
              <i>{m.who}</i>
              <span className="modetext">{m.text}</span>
              <span className="modego">Uruchom tryb →</span>
            </button>
          ))}
        </div>
        <section className="home-info">
          <h2>Informacja dla użytkownika</h2>
          <p>
            Testujesz prototyp systemu do zarządzania lotniskiem. Na lotnisku często brakuje nie samej informacji, ale tego, żeby dotarła ona do właściwej osoby we właściwym momencie. Na przykład opóźniony
            samolot blokuje stanowisko, bramka się zmienia, a pasażer albo pracownik przy bramce dowiaduje się o tym za późno.
          </p>
          <p>
            System ma trzy tryby korzystające z tych samych danych. Wybierz jeden powyżej. Po uruchomieniu dzień na lotnisku toczy się sam: po chwili zaczną przychodzić zdarzenia, np. opóźnienia, zmiany i
            awarie. Reaguj na nie tak, jak zrobiłaby to osoba w tej roli. Telefony są symulowane w oknie przeglądarki, a obok nich panel <b>„Wokół Ciebie”</b> opisuje, co dzieje się dookoła. Dane są
            przykładowe. Funkcje, których prototyp jeszcze nie obsługuje, wyświetlają o tym komunikat.
          </p>
          <button className="btn" onClick={() => setInfo((v) => !v)}>
            {info ? '▾' : '▸'} Najważniejsze pojęcia (tryb dyspozytora)
          </button>
          {info && (
            <dl className="gloss">
              {['stanowisko', 'kategoria', 'bramka', 'przydzial', 'konflikt', 'proba', 'publikacja', 'potwierdzenie'].map((k) => (
                <React.Fragment key={k}>
                  <dt>{GLOSSARY[k].term}</dt>
                  <dd>{GLOSSARY[k].text}</dd>
                </React.Fragment>
              ))}
            </dl>
          )}
        </section>
      </div>
    );
  }

  const m = MODES.find((x) => x.id === mode)!;
  return (
    <div className={'run run-' + mode}>
      <div className="runbar">
        <button className="btn sm" onClick={() => setMode(null)}>
          ‹ Zmień tryb
        </button>
        <span className="runtask">
          <b>{m.title}</b> · {m.device} · {m.who}
        </span>
        <button className="btn sm" onClick={() => setRunKey(Date.now())} title="Uruchamia symulowany dzień od początku">
          ↺ Uruchom dzień od nowa
        </button>
      </div>
      {mode === 'dispatcher' && <Dispatcher key={runKey} tourSeen={tourSeen} onTourSeen={() => setTourSeen(true)} onExit={() => setMode(null)} />}
      {mode === 'worker' && (
        <PhoneStage>
          <Worker key={runKey} />
        </PhoneStage>
      )}
      {mode === 'passenger' && (
        <PhoneStage>
          <Passenger key={runKey} />
        </PhoneStage>
      )}
    </div>
  );
}

function PhoneStage({ children }: { children: React.ReactNode }) {
  const s = useFitScale(760, 830, 40, 1.15);
  return (
    <div className="phone-stage">
      <div style={{ transform: `scale(${s})` }}>{children}</div>
    </div>
  );
}
