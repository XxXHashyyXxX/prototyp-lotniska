import React, { useState } from 'react';
import Dispatcher from './dispatcher/Dispatcher';
import Worker from './worker/Worker';
import Passenger from './passenger/Passenger';
import { GLOSSARY } from './glossary';
import { useFitScale } from './ui';

type Who = 'dispatcher' | 'worker' | 'passenger';

interface TaskDef {
  n: 1 | 2 | 3 | 4 | 5 | 6;
  who: Who;
  role: string;
  text: string;
}

// Treść kart zadań — taka sama jak w testach prototypu niskiej wierności (cz. 4, pkt 3).
export const TASKS: TaskDef[] = [
  { n: 1, who: 'dispatcher', role: 'Dyspozytor w centrum operacyjnym', text: 'Lot LO 3921 z Frankfurtu jest opóźniony o 40 minut. Zadbaj o to, żeby w planie stanowisk nie było konfliktów, i opublikuj zmiany.' },
  { n: 2, who: 'dispatcher', role: 'Dyspozytor w trakcie szkolenia (tryb szkoleniowy włączony)', text: 'Na stanowisku 14 pojawił się konflikt. Dowiedz się, z czego wynika, rozwiąż go i opublikuj zmiany.' },
  { n: 3, who: 'dispatcher', role: 'Dyspozytor w centrum operacyjnym', text: 'Przy bramce 2 zepsuł się czytnik kart pokładowych. Przywróć lot LO 3921 na bramkę 5 i upewnij się, że wszyscy pracownicy o tym wiedzą.' },
  { n: 4, who: 'worker', role: 'Pracownik obsługi bramki, tablet służbowy', text: 'Przygotowujesz boarding przy bramce 5. Zareaguj na to, co pokaże urządzenie, i przekaż pasażerom informację — także po angielsku.' },
  { n: 5, who: 'worker', role: 'Pracownik obsługi bramki, telefon służbowy', text: 'Przy Twojej bramce przestał działać czytnik kart pokładowych. Zgłoś to dyspozytorowi.' },
  { n: 6, who: 'passenger', role: 'Pasażerka; lecisz rzadko; aplikacja lotniska jest zainstalowana', text: 'Lecisz LO 3921 do Frankfurtu. Siedzisz w kawiarni za kontrolą bezpieczeństwa. Sprawdź, czy zdążysz jeszcze kupić prezent, i dowiedz się, jak dojść do bramki.' },
];

const WHO_LABEL: Record<Who, string> = {
  dispatcher: 'Dyspozytor — aplikacja desktopowa',
  worker: 'Pracownik lotniska — telefon / tablet służbowy',
  passenger: 'Pasażer — aplikacja mobilna',
};

type Route = { page: 'home' } | { page: 'card'; task: TaskDef } | { page: 'run'; task?: TaskDef; who: Who; key: number };

export default function App() {
  const [route, setRoute] = useState<Route>({ page: 'home' });
  const [done, setDone] = useState<Set<number>>(new Set());
  const [tourSeen, setTourSeen] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [info, setInfo] = useState(false);

  const home = () => {
    setShowCard(false);
    setRoute({ page: 'home' });
  };

  if (route.page === 'home') {
    return (
      <div className="home">
        <header>
          <div>
            <small>Interfejsy graficzne · projekt zespołowy · część 5 — prototyp komputerowy</small>
            <h1>System zarządzania lotniskiem</h1>
            <p className="muted">Zespół: Maciej Dolny, Bastian Haltof, Bartosz Laufer, Jakub Łodej</p>
          </div>
        </header>
        <div className="home-grid">
          <section className="home-info">
            <h2>Informacja dla użytkownika</h2>
            <p>
              Testujesz prototyp systemu do zarządzania lotniskiem. Na lotnisku często brakuje nie samej informacji, ale tego, żeby dotarła ona do właściwej osoby we właściwym momencie. Na przykład opóźniony
              samolot blokuje stanowisko, bramka się zmienia, a pasażer albo pracownik przy bramce dowiaduje się o tym za późno.
            </p>
            <p>System ma trzy interfejsy, które korzystają z tych samych danych:</p>
            <ul>
              <li>
                <b>Dyspozytor:</b> program na komputerze w centrum operacyjnym. Dyspozytor układa plan dnia, czyli przydziela samolotom stanowiska postojowe i bramki, i reaguje na opóźnienia i konflikty. To
                narzędzie dla przeszkolonych osób — dlatego ma <b>tryb szkoleniowy</b> z przewodnikiem i podpowiedziami.
              </li>
              <li>
                <b>Pracownik lotniska:</b> aplikacja na służbowy telefon lub tablet. Pokazuje pracownikowi jego zadania i informuje go o zmianach. Pracownik często używa jej w ruchu, w hałasie i w rękawicach.
              </li>
              <li>
                <b>Pasażer / osoba odbierająca:</b> aplikacja mobilna z informacją o locie, zmianach i drodze do bramki.
              </li>
            </ul>
            <p>
              Telefony są symulowane w oknie przeglądarki. Dane są przykładowe, a niektóre funkcje poza zadaniami nie działają (prototyp powie Ci o tym). Każde zadanie zaczyna się od żółtej karty, która mówi, kim
              jesteś. Myśl na głos. Kiedy uznasz, że zadanie jest wykonane, powiedz „gotowe” i kliknij „Zakończ zadanie”.
            </p>
            <button className="btn" onClick={() => setInfo((v) => !v)}>
              {info ? '▾' : '▸'} Najważniejsze pojęcia (interfejs dyspozytora)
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
          <section className="home-tasks">
            <h2>Zadania</h2>
            {(['dispatcher', 'worker', 'passenger'] as Who[]).map((w) => (
              <div key={w} className="taskgroup">
                <h3>{WHO_LABEL[w]}</h3>
                {TASKS.filter((t) => t.who === w).map((t) => (
                  <button key={t.n} className="taskbtn" onClick={() => setRoute({ page: 'card', task: t })}>
                    <span className="tnum">{done.has(t.n) ? '✓' : t.n}</span>
                    <span>
                      <b>Zadanie {t.n}</b>
                      <small>{t.text}</small>
                    </span>
                  </button>
                ))}
                <button className="linkbtn" onClick={() => setRoute({ page: 'run', who: w, key: Date.now() })}>
                  Tryb swobodny (bez karty zadania) →
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>
    );
  }

  if (route.page === 'card') return <TaskCard task={route.task} onStart={() => setRoute({ page: 'run', task: route.task, who: route.task.who, key: Date.now() })} onBack={home} />;

  const t = route.task;
  return (
    <div className={'run run-' + route.who}>
      <div className="runbar">
        <button className="btn sm" onClick={home}>
          ‹ Menu
        </button>
        {t ? (
          <>
            <span className="runtask">
              <b>Zadanie {t.n}</b> · {t.role}
            </span>
            <button className="btn sm" onClick={() => setShowCard((v) => !v)}>
              {showCard ? 'Ukryj kartę' : 'Pokaż kartę zadania'}
            </button>
            <button
              className="btn sm"
              onClick={() => {
                setShowCard(false);
                setRoute({ ...route, key: Date.now() });
              }}
            >
              Zacznij od nowa
            </button>
            <button
              className="btn sm primary"
              onClick={() => {
                setDone((d) => new Set(d).add(t.n));
                home();
              }}
            >
              Gotowe — zakończ zadanie
            </button>
          </>
        ) : (
          <span className="runtask">
            <b>Tryb swobodny</b> · {WHO_LABEL[route.who]}
          </span>
        )}
      </div>
      {showCard && t && (
        <div className="cardpeek">
          <small>ZADANIE {t.n}</small>
          <i>Rola: {t.role}</i>
          <p>{t.text}</p>
        </div>
      )}
      {route.who === 'dispatcher' && <Dispatcher key={route.key} task={(t?.n ?? 0) as 0 | 1 | 2 | 3} tourSeen={tourSeen} onTourSeen={() => setTourSeen(true)} onExit={home} />}
      {route.who === 'worker' && (
        <PhoneStage>
          <Worker key={route.key} task={(t?.n ?? 0) as 0 | 4 | 5} />
        </PhoneStage>
      )}
      {route.who === 'passenger' && (
        <PhoneStage>
          <Passenger key={route.key} />
        </PhoneStage>
      )}
    </div>
  );
}

function PhoneStage({ children }: { children: React.ReactNode }) {
  const s = useFitScale(400, 830, 50, 1.15);
  return (
    <div className="phone-stage">
      <div style={{ transform: `scale(${s})` }}>{children}</div>
    </div>
  );
}

function TaskCard({ task, onStart, onBack }: { task: TaskDef; onStart: () => void; onBack: () => void }) {
  const wide = task.who === 'dispatcher';
  return (
    <div className="cardstage">
      <div className={'taskcard' + (wide ? ' wide' : '')}>
        <small>ZADANIE {task.n}</small>
        <i>Rola: {task.role}</i>
        <p>{task.text}</p>
        <span style={{ flex: 1 }} />
        <button className="btn primary big" autoFocus onClick={onStart}>
          Rozpocznij
        </button>
      </div>
      <div className="cardhint">Myśl na głos. Kiedy uznasz, że zadanie jest wykonane, powiedz „gotowe”.</div>
      <button className="linkbtn light" onClick={onBack}>
        ‹ wróć do listy zadań
      </button>
    </div>
  );
}
