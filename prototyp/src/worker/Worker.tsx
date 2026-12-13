import React, { useEffect, useRef, useState } from 'react';
import { Phone, useTick } from '../ui';

// Aplikacja pracownika lotniska (telefon / tablet służbowy): ekrany P-A … P-E.

type Screen = 'tasks' | 'change' | 'details' | 'show' | 'report' | 'changes' | 'call';
type Lang = 'PL' | 'EN' | 'DE' | 'UA';

const MSG: Record<Lang, string> = {
  PL: 'Lot LO 3921 do Frankfurtu odlatuje z bramki 2, a nie 5. Powód: opóźniony przylot samolotu. Boarding bez zmian, o 10:20.',
  EN: 'Flight LO 3921 to Frankfurt now departs from gate 2, not gate 5. Reason: late arrival of the aircraft. Boarding unchanged at 10:20.',
  DE: 'Flug LO 3921 nach Frankfurt startet jetzt von Gate 2, nicht von Gate 5. Grund: verspätete Ankunft des Flugzeugs. Boarding unverändert um 10:20.',
  UA: 'Рейс LO 3921 до Франкфурта вилітає з виходу 2, а не 5. Причина: запізнення прибуття літака. Посадка без змін, о 10:20.',
};
const SPEECH: Record<Lang, string> = { PL: 'pl-PL', EN: 'en-GB', DE: 'de-DE', UA: 'uk-UA' };
const SHOW2: Record<Lang, { head: string; gate: string; instead: string; unchanged: string; reason: string }> = {
  PL: { head: 'GATE CHANGE', gate: 'GATE', instead: 'instead of 5', unchanged: 'unchanged', reason: 'Reason: late arrival of the aircraft.' },
  EN: { head: 'GATE CHANGE', gate: 'GATE', instead: 'instead of 5', unchanged: 'unchanged', reason: 'Reason: late arrival of the aircraft.' },
  DE: { head: 'GATE-WECHSEL', gate: 'GATE', instead: 'statt 5', unchanged: 'unverändert', reason: 'Grund: verspätete Ankunft des Flugzeugs.' },
  UA: { head: 'ЗМІНА ВИХОДУ', gate: 'ВИХІД', instead: 'замість 5', unchanged: 'без змін', reason: 'Причина: запізнення прибуття літака.' },
};

interface Job {
  id: string;
  time: string;
  code: string;
  route: string;
  place: string;
  sub: string;
}

const NEXT: Job[] = [
  { id: 'W6', time: '11:05', code: 'W6 1234', route: 'Budapeszt', place: 'Bramka 7', sub: '4 min pieszo' },
  { id: 'EK', time: '12:40', code: 'EK 180', route: 'Dubaj', place: 'Bramka 12', sub: 'non-Schengen · 9 min pieszo' },
];

export default function Worker({ task }: { task: 0 | 4 | 5 }) {
  const [screen, setScreen] = useState<Screen>('tasks');
  const [prevScreen, setPrevScreen] = useState<Screen>('tasks');
  const [gate, setGate] = useState(task === 5 ? 2 : 5);
  const [change, setChange] = useState<'none' | 'pending' | 'confirmed'>(task === 5 ? 'confirmed' : 'none');
  const [shake, setShake] = useState(false);
  const [lang, setLang] = useState<Lang>('PL');
  const [speaking, setSpeaking] = useState<Lang | null>(null);
  const [doneJob, setDoneJob] = useState<{ until: number } | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [partialAsk, setPartialAsk] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  // zgłoszenie problemu
  const [cat, setCat] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [voice, setVoice] = useState<'none' | 'rec' | 'done'>('none');
  const [recSec, setRecSec] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const [report, setReport] = useState<'idle' | 'offline' | 'read'>('idle');
  const [playing, setPlaying] = useState(false);
  const [jobPick, setJobPick] = useState(false);
  const [reportJob, setReportJob] = useState('LO 3921 · Bramka 2 (teraz)');
  const [online, setOnline] = useState(true);
  useTick(500, !!doneJob);

  // zadanie 4: zmiana bramki przychodzi chwilę po starcie
  useEffect(() => {
    if (task !== 4) return;
    const t = window.setTimeout(() => {
      setChange('pending');
      setPrevScreen('tasks');
      setScreen('change');
    }, 1600);
    return () => clearTimeout(t);
  }, [task]);

  // wibracja powtarzana do skutku przy nowej zmianie
  useEffect(() => {
    if (screen !== 'change') return;
    const buzz = () => {
      setShake(true);
      window.setTimeout(() => setShake(false), 700);
      try {
        navigator.vibrate?.(400);
      } catch {}
    };
    buzz();
    const i = window.setInterval(buzz, 4000);
    return () => clearInterval(i);
  }, [screen]);

  // nagrywanie notatki
  useEffect(() => {
    if (voice !== 'rec') return;
    const i = window.setInterval(() => setRecSec((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, [voice]);

  // zgłoszenie bez zasięgu: po chwili wraca sieć i dyspozytor odczytuje zgłoszenie
  useEffect(() => {
    if (report !== 'offline') return;
    const t = window.setTimeout(() => {
      setOnline(true);
      setReport('read');
      setShake(true);
      window.setTimeout(() => setShake(false), 600);
    }, 5000);
    return () => clearTimeout(t);
  }, [report]);

  const stopSpeech = () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    setSpeaking(null);
  };
  const speakTimer = useRef<number>();
  const speak = () => {
    stopSpeech();
    setSpeaking(lang);
    clearTimeout(speakTimer.current);
    speakTimer.current = window.setTimeout(() => setSpeaking(null), 7000);
    try {
      const u = new SpeechSynthesisUtterance(MSG[lang]);
      u.lang = SPEECH[lang];
      u.onend = () => setSpeaking(null);
      window.speechSynthesis.speak(u);
    } catch {}
  };
  useEffect(() => () => stopSpeech(), []);

  const go = (s: Screen) => {
    stopSpeech();
    setPrevScreen(screen);
    setScreen(s);
  };

  const confirm = () => {
    setChange('confirmed');
    setGate(2);
    setScreen('tasks');
  };

  const send = () => {
    if (!cat) {
      setInvalid(true);
      return;
    }
    setOnline(false);
    setReport('offline');
  };

  const jobs = [{ id: 'LO', time: '10:20', code: 'LO 3921', route: 'Frankfurt', place: `Bramka ${gate}`, sub: 'boarding 10:20 · za 18 min' }, ...NEXT];
  const now = jobs[currentIdx];
  const rest = jobs.slice(currentIdx + 1);
  const secLeft = doneJob ? Math.max(0, Math.ceil((doneJob.until - Date.now()) / 1000)) : 0;
  useEffect(() => {
    if (doneJob && secLeft === 0) setDoneJob(null);
  }, [secLeft, doneJob]);

  const tabbar = (
    <div className="w-tabs">
      <button className={screen === 'tasks' || screen === 'details' ? 'on' : ''} onClick={() => go('tasks')}>
        Zadania
      </button>
      <button className={'mid' + (screen === 'changes' ? ' on' : '')} onClick={() => go('changes')}>
        Zmiany ({change === 'none' ? 0 : 1})
      </button>
      <button className={screen === 'report' ? 'on' : ''} onClick={() => go('report')}>
        Zgłoś problem
      </button>
    </div>
  );

  let body: React.ReactNode;

  if (screen === 'change') {
    body = (
      <div className="w-change">
        <div className="w-vib">〰 wibracja co 4 s, aż potwierdzisz</div>
        <h1>ZMIANA BRAMKI</h1>
        <div className="w-chcard">
          <div>LO 3921 · Frankfurt</div>
          <div className="w-big">
            Bramka 5 <span>→</span> 2
          </div>
          <div className="muted">boarding bez zmian: 10:20</div>
        </div>
        <div className="w-why">
          <b>Dlaczego?</b>
          <p>Przylot samolotu opóźniony o 40 min, bramka 5 jest zajęta przez inny lot.</p>
        </div>
        <div className="w-from">Wysłał: dyspozytor A. Nowak · 10:02</div>
        <span style={{ flex: 1 }} />
        <button className="w-confirm" onClick={confirm}>
          POTWIERDZAM
        </button>
        <button className="w-callbtn" onClick={() => go('call')}>
          Zadzwoń do dyspozytora
        </button>
      </div>
    );
  } else if (screen === 'call') {
    body = (
      <div className="w-call">
        <span style={{ flex: 1 }} />
        <div className="muted">Łączenie…</div>
        <h2>Dyspozytor — A. Nowak</h2>
        <span style={{ flex: 1 }} />
        <button className="hangup" onClick={() => setScreen(prevScreen === 'call' ? 'tasks' : prevScreen)}>
          Rozłącz
        </button>
      </div>
    );
  } else if (screen === 'show') {
    const s = SHOW2[lang];
    body = (
      <div className="w-show" onClick={() => setScreen('details')}>
        <div className="w-show-head">
          <small>ZMIANA BRAMKI · {s.head}</small>
          <b>LO 3921 → Frankfurt</b>
        </div>
        <div className="w-show-gate">BRAMKA / {s.gate}</div>
        <div className="w-show-num">2</div>
        <div className="w-show-l">zamiast 5 · {s.instead}</div>
        <div className="w-show-l">
          Boarding 10:20 (bez zmian / {s.unchanged})
        </div>
        <div className="w-show-r">
          Powód: opóźniony przylot samolotu.
          <br />
          {s.reason}
        </div>
        <span style={{ flex: 1 }} />
        <div className="w-show-foot">dotknij ekranu, aby wrócić</div>
      </div>
    );
  } else if (screen === 'details') {
    body = (
      <>
        <div className="w-head">
          <button className="back" onClick={() => go('tasks')}>
            ‹
          </button>
          <div>
            <h2>LO 3921 · Frankfurt</h2>
            <small>odlot 10:50 · Schengen</small>
          </div>
        </div>
        <div className="w-scroll">
          <table className="w-tab">
            <tbody>
              <tr>
                <td>Bramka</td>
                <td>
                  <b>{gate}</b> {change === 'confirmed' && <span className="chg">ZMIENIONA z 5</span>}
                </td>
              </tr>
              <tr>
                <td>Stanowisko</td>
                <td>
                  <b>7</b>
                </td>
              </tr>
              <tr>
                <td>Boarding</td>
                <td>
                  <b>10:20 (za 18 min)</b>
                </td>
              </tr>
              <tr>
                <td>Samolot</td>
                <td>
                  <b>Embraer 195</b>
                </td>
              </tr>
              <tr>
                <td>Pasażerów</td>
                <td>
                  <b>112</b>
                </td>
              </tr>
            </tbody>
          </table>
          {change === 'confirmed' && (
            <>
              <div className="w-label">CO POWIEDZIEĆ PASAŻEROM</div>
              <div className="w-msg" lang={SPEECH[lang]}>
                {MSG[lang]}
              </div>
              <div className="w-langs">
                {(['PL', 'EN', 'DE', 'UA'] as Lang[]).map((l) => (
                  <button key={l} className={lang === l ? 'on' : ''} onClick={() => (stopSpeech(), setLang(l))}>
                    {l}
                  </button>
                ))}
              </div>
              <button className="w-btn" onClick={() => go('show')}>
                Pokaż pasażerom na ekranie
              </button>
              {speaking ? (
                <div className="w-speaking">
                  <span>🔈 Odczytuję komunikat ({speaking}) przez głośnik bramki…</span>
                  <button onClick={stopSpeech}>Zatrzymaj</button>
                </div>
              ) : (
                <button className="w-btn primary" onClick={speak}>
                  Odczytaj przez głośnik bramki
                </button>
              )}
            </>
          )}
          {change !== 'confirmed' && <p className="muted small">Brak zmian dla tego lotu.</p>}
        </div>
        {tabbar}
      </>
    );
  } else if (screen === 'changes') {
    body = (
      <>
        <div className="w-head">
          <div>
            <h2>Zmiany</h2>
            <small>dzisiaj · tylko Twoje zadania</small>
          </div>
        </div>
        <div className="w-scroll">
          {change === 'none' && <p className="muted">Brak zmian w Twoich zadaniach.</p>}
          {change !== 'none' && (
            <div className={'w-card ' + (change === 'pending' ? 'pend' : '')}>
              <small>10:02 · LO 3921 · Frankfurt</small>
              <div className="w-big2">Bramka 5 → 2</div>
              <small>Powód: opóźniony przylot samolotu</small>
              {change === 'pending' ? (
                <button className="w-btn primary" onClick={() => go('change')}>
                  Otwórz i potwierdź
                </button>
              ) : (
                <div className="w-okline">✓ Potwierdzono 10:02</div>
              )}
            </div>
          )}
        </div>
        {tabbar}
      </>
    );
  } else if (screen === 'report') {
    body = (
      <>
        <div className="w-head">
          <div>
            <h2>Zgłoś problem</h2>
            <small>dyspozytor dostanie je od razu</small>
          </div>
        </div>
        <div className="w-scroll w-form">
          <div className="w-q">1. Którego zadania dotyczy?</div>
          <button className="w-sel" onClick={() => setJobPick((v) => !v)}>
            ✓ {reportJob}
            <span className="muted">{jobPick ? '▴' : 'zmień ▾'}</span>
          </button>
          {jobPick && (
            <div className="w-picker">
              {[`LO 3921 · Bramka ${gate} (teraz)`, 'W6 1234 · Bramka 7 (11:05)', 'EK 180 · Bramka 12 (12:40)', 'Nie dotyczy zadania'].map((j) => (
                <button
                  key={j}
                  onClick={() => {
                    setReportJob(j);
                    setJobPick(false);
                  }}
                >
                  {j}
                </button>
              ))}
            </div>
          )}
          {invalid && !cat && <div className="w-invalid">Wybierz, co się dzieje (krok 2)</div>}
          <div className="w-q">2. Co się dzieje?</div>
          <div className="w-tiles">
            {['Awaria sprzętu', 'Brak ludzi', 'Opóźnienie obsługi', 'Inne…'].map((c) => (
              <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="w-q">3. Szczegóły {cat === 'Inne…' ? '(opisz krótko)' : '(opcjonalnie)'}</div>
          {voice === 'none' && (
            <div className="w-note">
              <input placeholder={'np. „czytnik kart nie reaguje”'} value={note} onChange={(e) => setNote(e.target.value)} />
              <button
                onClick={() => {
                  setRecSec(0);
                  setVoice('rec');
                }}
              >
                🎤 nagraj
              </button>
            </div>
          )}
          {voice === 'rec' && (
            <div className="w-note rec">
              <span>● Nagrywanie… 0:{String(recSec).padStart(2, '0')}</span>
              <button onClick={() => setVoice('done')}>■ Zakończ</button>
            </div>
          )}
          {voice === 'done' && (
            <div className="w-note">
              <span>
                ● notatka głosowa 0:{String(Math.max(recSec, 2)).padStart(2, '0')}{' '}
                <button
                  className="linkbtn"
                  onClick={() => {
                    setPlaying(true);
                    window.setTimeout(() => setPlaying(false), 2500);
                  }}
                >
                  {playing ? '■ odtwarzam' : '▶ odsłuchaj'}
                </button>
              </span>
              <button onClick={() => setVoice('none')} aria-label="Usuń notatkę">
                ✕
              </button>
            </div>
          )}
          <span style={{ flex: 1 }} />
          {report === 'offline' ? (
            <div className="w-offline">
              <b>Brak zasięgu</b>
              <p>Zgłoszenie zostanie wysłane automatycznie, gdy wróci sieć. Możesz schować telefon — damy znać wibracją.</p>
              <button onClick={() => go('tasks')}>Wróć do zadań</button>
            </div>
          ) : report === 'read' ? (
            <div className="w-sent">
              <b>✓ Zgłoszenie odczytane przez dyspozytora (10:04)</b>
              <p>Technik w drodze.</p>
              <button onClick={() => go('tasks')}>Wróć do zadań</button>
            </div>
          ) : (
            <>
              <div className="w-info">Brak zasięgu? Zgłoszenie zostanie wysłane automatycznie, gdy wróci sieć.</div>
              <button className="w-send" onClick={send}>
                WYŚLIJ ZGŁOSZENIE
              </button>
            </>
          )}
        </div>
        {tabbar}
      </>
    );
  } else {
    // P-A: moje zadania
    const top =
      report === 'read' ? (
        <div className="w-top ok">✓ Zgłoszenie odczytane przez dyspozytora (10:04). Technik w drodze.</div>
      ) : report === 'offline' ? (
        <div className="w-top warn">⏳ Zgłoszenie czeka na zasięg — wyślemy je automatycznie.</div>
      ) : change === 'pending' ? (
        <button className="w-top warn" onClick={() => go('change')}>
          ! Zmiana czeka na potwierdzenie — dotknij
        </button>
      ) : change === 'confirmed' && task === 4 ? (
        <div className="w-top ok">✓ Potwierdzono 10:02: bramka 5 → 2</div>
      ) : (
        <div className="w-top calm">Brak zmian do potwierdzenia ✓</div>
      );
    body = (
      <>
        <div className="w-head">
          <div>
            <h2>Moje zadania</h2>
            <small>Jan Kowalski · obsługa bramki · zmiana 06:00–14:00</small>
          </div>
        </div>
        <div className="w-scroll">
          {top}
          {flash && <div className="w-top ok">{flash}</div>}
          <div className="w-label">TERAZ</div>
          {now ? (
            <div className="w-now">
              <div className="w-now-t">
                {now.code} · {now.route}
              </div>
              <div className="w-now-big">{now.place}</div>
              <div className="w-now-s">{now.sub}</div>
              <div className="w-now-btns">
                <button onClick={() => (now.id === 'LO' ? go('details') : setFlash('Szczegóły tego lotu będą dostępne 30 min przed boardingiem.'))}>Szczegóły</button>
                <button
                  className="primary"
                  onClick={() => {
                    setCurrentIdx((i) => i + 1);
                    setDoneJob({ until: Date.now() + 10000 });
                    setFlash(null);
                  }}
                >
                  Zakończone ✓
                </button>
              </div>
            </div>
          ) : (
            <p className="muted">Wszystkie zadania na tej zmianie są zakończone. 🎉</p>
          )}
          {rest.length > 0 && <div className="w-label">NASTĘPNE</div>}
          {rest.map((j) => (
            <div key={j.id} className="w-next">
              <b>
                {j.time} · {j.code} · {j.route}
              </b>
              <small>
                {j.place} · {j.sub}
              </small>
            </div>
          ))}
        </div>
        {doneJob && (
          <div className="w-snack">
            <span>✓ Zadanie {jobs[currentIdx - 1]?.code} zakończone</span>
            <button
              onClick={() => {
                setCurrentIdx((i) => i - 1);
                setDoneJob(null);
              }}
            >
              COFNIJ ({secLeft} s)
            </button>
            <button className="linkbtn light" onClick={() => setPartialAsk(true)}>
              Wykonane częściowo…
            </button>
          </div>
        )}
        {partialAsk && (
          <div className="w-sheet">
            <b>Co zostało do zrobienia?</b>
            {['Boarding nieskończony', 'Bagaże nie załadowane', 'Inne (notatka głosowa)'].map((o) => (
              <button
                key={o}
                onClick={() => {
                  setPartialAsk(false);
                  setDoneJob(null);
                  setFlash(`Oznaczono jako wykonane częściowo: ${o.toLowerCase()}. Dyspozytor dostał informację.`);
                }}
              >
                {o}
              </button>
            ))}
            <button className="linkbtn" onClick={() => setPartialAsk(false)}>
              Anuluj
            </button>
          </div>
        )}
        {tabbar}
      </>
    );
  }

  return (
    <Phone shake={shake} net={online ? 'LTE' : 'brak sieci'} theme={screen === 'call' ? 'dark' : screen === 'change' ? 'orange' : undefined}>
      {body}
    </Phone>
  );
}
