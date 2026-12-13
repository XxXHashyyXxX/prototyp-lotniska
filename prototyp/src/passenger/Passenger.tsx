import React, { useEffect, useRef, useState } from 'react';
import { Phone } from '../ui';
import { hm } from '../dispatcher/model';
import Surroundings, { EnvItem } from '../Surroundings';

// Aplikacja pasażera: S-C (powiadomienie na ekranie blokady), S-B (Mój lot), S-D (droga do bramki).

type Screen = 'lock' | 'flight' | 'route';

export default function Passenger() {
  const [screen, setScreen] = useState<Screen>('lock');
  const [notif, setNotif] = useState<'none' | 'new' | 'seen'>('none');
  const [shake, setShake] = useState(false);
  const [explain, setExplain] = useState(false);
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<'PL' | 'EN'>('PL');
  const [clock, setClock] = useState(10 * 60 + 1);
  const [env, setEnv] = useState<EnvItem[]>([
    {
      time: 10 * 60 + 1,
      text: 'Lecisz LO 3921 do Frankfurtu (odlot 10:50). Przeszłaś już kontrolę bezpieczeństwa i siedzisz w kawiarni w strefie wolnocłowej. Masz jeszcze ochotę kupić prezent. Telefon leży na stoliku, ekran jest zablokowany.',
    },
  ]);
  const fired = useRef(false);
  const [banner, setBanner] = useState(false);
  const screenRef = useRef<Screen>('lock');

  // zmiana bramki przychodzi jako powiadomienie po kilku sekundach
  const fire = () => {
    if (fired.current) return;
    fired.current = true;
    setClock(10 * 60 + 2);
    setNotif('new');
    if (screenRef.current !== 'lock') setBanner(true);
    setShake(true);
    window.setTimeout(() => setShake(false), 700);
    setEnv((e) => [...e, { time: 10 * 60 + 2, text: 'Telefon zawibrował na stoliku.' }]);
  };
  useEffect(() => {
    const t = window.setTimeout(fire, 5000);
    return () => clearTimeout(t);
  }, []);

  screenRef.current = screen;
  const en = lang === 'EN';
  // przed powiadomieniem lot ma jeszcze starą bramkę 5
  const changed = notif !== 'none';
  const g = changed ? 2 : 5;
  const walk = changed ? 7 : 5;
  let body: React.ReactNode;

  if (screen === 'lock') {
    body = (
      <div className="p-lock">
        <div className="p-clock">{hm(clock)}</div>
        <div className="p-date">wtorek, 16 listopada</div>
        {notif === 'new' && (
          <div className="p-notif new">
            <div className="p-notif-app">LOTNISKO KRAKÓW · teraz</div>
            <button className="p-notif-body" onClick={() => setScreen('flight')}>
              <b>Zmiana bramki: LO 3921 do Frankfurtu</b>
              <span>Nowa bramka: 2 (była 5). Do wejścia na pokład 18 min, dojście ok. 7 min.</span>
            </button>
            <div className="p-notif-btns">
              <button className="primary" onClick={() => setScreen('route')}>
                Pokaż drogę
              </button>
              <button onClick={() => setNotif('seen')}>OK</button>
            </div>
          </div>
        )}
        {notif === 'seen' && (
          <button className="p-notif" onClick={() => setScreen('flight')}>
            <div className="p-notif-app">LOTNISKO KRAKÓW · teraz</div>
            <span>Zmiana bramki: LO 3921 → bramka 2. Dotknij, aby otworzyć „Mój lot”.</span>
          </button>
        )}
        <div className="p-notif old">
          <div className="p-notif-app">LOTNISKO KRAKÓW · 09:15</div>
          <span>Śledzisz lot LO 3921. Powiadomimy Cię o każdej zmianie.</span>
        </div>
        <span style={{ flex: 1 }} />
        <button className="p-unlock" onClick={() => setScreen('flight')}>
          ✈ Otwórz aplikację lotniska
        </button>
      </div>
    );
  } else if (screen === 'flight') {
    body = (
      <>
        <div className="p-head">
          <div>
            <h2>{en ? 'My flight' : 'Mój lot'}</h2>
            <small>LO 3921 · Kraków → Frankfurt · {en ? 'departure' : 'odlot'} 10:50</small>
          </div>
          <button className="p-lang" onClick={() => setLang(en ? 'PL' : 'EN')} aria-label="Zmień język">
            {en ? 'EN' : 'PL'} ▾
          </button>
        </div>
        <div className="p-scroll">
          <div className="p-gatebox">
            <div className="muted">{en ? 'Gate' : 'Bramka'}</div>
            <div className="p-gate">{g}</div>
            {changed && <div className="p-changed">{en ? 'CHANGED — previously gate 5' : 'ZMIENIONA — wcześniej bramka 5'}</div>}
          </div>
          <div className="p-two">
            <div>
              <b>{10 * 60 + 20 - clock} min</b>
              <span>
                {en ? 'until boarding' : 'do wejścia na pokład'}
                <br />
                (10:20)
              </span>
            </div>
            <div>
              <b>ok. {walk} min</b>
              <span>
                {en ? `walk to gate ${g}` : `drogi do bramki ${g}`}
                <br />
                {en ? 'from where you are' : 'z miejsca, gdzie jesteś'}
              </span>
            </div>
          </div>
          <div className="p-ok">
            <b>{en ? 'You have time.' : 'Masz czas.'}</b> {en ? `Leave at the latest at ${hm(10 * 60 + 20 - walk - 3)}.` : `Wyjdź najpóźniej o ${hm(10 * 60 + 20 - walk - 3)}.`}
            <small>{en ? 'Includes 3 min buffer.' : 'Z zapasem 3 min na drogę.'}</small>
          </div>
          <button className="p-what" onClick={() => setExplain((v) => !v)}>
            ⓘ {en ? 'What is boarding?' : 'Co to jest „wejście na pokład” (boarding)?'} {explain ? '▴' : '▾'}
          </button>
          {explain && (
            <div className="p-explain">
              {en
                ? 'Boarding is when you show your boarding pass at the gate and get on the plane. Be at the gate before 10:20.'
                : 'To moment, kiedy przy bramce pokazuje się kartę pokładową i wchodzi do samolotu. Bądź przy bramce przed 10:20.'}
            </div>
          )}
          <div className="p-facts">
            <div>
              <span>{en ? 'Departure' : 'Odlot'}</span>
              <b>10:50</b>
            </div>
            <div>
              <span>{en ? 'Status' : 'Status'}</span>
              <b>{en ? 'on time' : 'zgodnie z planem'}</b>
            </div>
            <div>
              <span>{en ? 'Passport control' : 'Kontrola paszportowa'}</span>
              <b>{en ? 'not needed (Schengen)' : 'niepotrzebna (Schengen)'}</b>
            </div>
          </div>
          <span style={{ flex: 1 }} />
          <button className="p-primary" onClick={() => setScreen('route')}>
            {en ? 'Show the way to the gate' : 'Pokaż drogę do bramki'}
          </button>
          <div className="p-small">🔔 {en ? 'Notifications for this flight: on' : 'Powiadomienia o tym locie: włączone'}</div>
        </div>
      </>
    );
  } else {
    const steps = [
      ['Idź prosto korytarzem', '1 min'],
      g === 2 ? ['Skręć w prawo za strefą wolnocłową', 'szukaj tabliczek „Bramki 1–4 / Gates 1–4”'] : ['Skręć w prawo przed kontrolą bezpieczeństwa', 'szukaj tabliczek „Bramki 5–10 / Gates 5–10”'],
      [`Bramka ${g} jest po ${g === 2 ? 'lewej' : 'prawej'} stronie`, `razem ok. ${walk} min spokojnym krokiem`],
    ];
    body = (
      <>
        <div className="p-head light">
          <button className="back" onClick={() => setScreen('flight')} aria-label="Wróć">
            ‹
          </button>
          <h2>Droga do bramki {g}</h2>
          <span className="p-min">{walk} min</span>
        </div>
        <div className="p-scroll">
          <svg className="p-map" viewBox="0 0 340 230" role="img" aria-label={`Schemat terminalu z drogą do bramki ${g}`}>
            <rect x="1" y="1" width="338" height="228" rx="8" fill="#f4f4f4" stroke="#cfcfcf" />
            <rect x="14" y="14" width="146" height="76" rx="3" fill="#fff" stroke="#bbb" />
            <text x="20" y="30" fontSize="11" fill="#444">
              Strefa wolnocłowa
            </text>
            <rect x="180" y="14" width="146" height="76" rx="3" fill="#fff" stroke="#bbb" />
            <text x="186" y="30" fontSize="11" fill="#444">
              Bramki 1–4
            </text>
            <rect x="232" y={g === 2 ? 46 : 172} width="44" height="26" rx="4" fill="#2b2b2b" />
            <text x="254" y={g === 2 ? 64 : 190} fontSize="15" fill="#fff" fontWeight="700" textAnchor="middle">
              {g}
            </text>
            <rect x="14" y="140" width="146" height="76" rx="3" fill="#fff" stroke="#bbb" />
            <text x="20" y="156" fontSize="11" fill="#444">
              Kontrola bezp.
            </text>
            <rect x="180" y="140" width="146" height="76" rx="3" fill="#fff" stroke="#bbb" />
            <text x="186" y="156" fontSize="11" fill="#444">
              Bramki 5–10
            </text>
            <path d={g === 2 ? 'M88 124 V112 H254 V74' : 'M88 124 V128 H254 V170'} fill="none" stroke="#2f6fe4" strokeWidth="3.5" strokeDasharray="8 6" />
            <circle cx="88" cy="124" r="9" fill="#2f6fe4" />
            <circle cx="88" cy="124" r="15" fill="#2f6fe4" opacity=".2">
              <animate attributeName="r" values="10;18;10" dur="2s" repeatCount="indefinite" />
            </circle>
            <text x="102" y="130" fontSize="11" fill="#2f6fe4" fontWeight="600">
              Jesteś tutaj
            </text>
          </svg>
          <div className="p-okbox">
            <b>Kontrola paszportowa nie jest potrzebna</b>
            <span>Lot do Frankfurtu jest w strefie Schengen.</span>
          </div>
          <div className="w-label">KROK PO KROKU</div>
          {steps.map(([t, s], i) => (
            <button key={i} className={'p-step' + (i <= step ? ' done' : '')} onClick={() => setStep(i)}>
              <span className="dot" />
              <span>
                <b>{t}</b>
                <small>{s}</small>
              </span>
            </button>
          ))}
          <p className="p-small left">Jeśli bramka się zmieni, trasa przeliczy się sama i telefon zawibruje.</p>
          <span style={{ flex: 1 }} />
          <button className="p-secondary" onClick={() => setScreen('flight')}>
            ‹ Wróć do „Mój lot”
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="mode-wrap">
      <Phone time={hm(clock)} net="5G" battery="64%" shake={shake} theme={screen === 'lock' ? 'lock' : undefined}>
        {body}
        {banner && screen !== 'lock' && (
          <div className="p-banner">
            <b>Zmiana bramki: LO 3921 → bramka 2 (była 5)</b>
            <span>Do wejścia na pokład {10 * 60 + 20 - clock} min, dojście ok. 7 min.</span>
            <div>
              <button
                className="primary"
                onClick={() => {
                  setBanner(false);
                  setScreen('route');
                }}
              >
                Pokaż drogę
              </button>
              <button onClick={() => setBanner(false)}>OK</button>
            </div>
          </div>
        )}
      </Phone>
      <Surroundings role="Pasażerka — lecisz rzadko, aplikacja lotniska jest zainstalowana" items={env} canForce={notif === 'none'} onForce={fire} />
    </div>
  );
}
