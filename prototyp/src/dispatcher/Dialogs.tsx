import React, { useEffect, useState } from 'react';
import { Conflict, Plan, changedFlights, describeEval, diffEffects, fById, findConflicts, hm, solutions, standById } from './model';
import { Modal } from '../ui';
import { GLOSSARY } from '../glossary';

export interface Op {
  id: string;
  stand?: [string | null, string | null];
  gate?: [number | null, number];
}

export interface Decision {
  id: number;
  time: number;
  text: string;
  author: string;
  status: 'draft' | 'published';
  acks?: number;
  ops: Op[];
  reverted?: boolean;
  revertOf?: number;
}

// ---------------- D-B: wyjaśnienie konfliktu ----------------

export function ConflictDialog(p: {
  plan: Plan;
  conflicts: Conflict[];
  ids: string[];
  idx: number;
  trial: boolean;
  autoExplain: boolean;
  setAutoExplain: (v: boolean) => void;
  onIdx: (i: number) => void;
  onSeen: (id: string) => void;
  onClose: () => void;
  onShow: (flights: string[]) => void;
  onApply: (flight: string, stand: string) => void;
  onTrial: (flight: string, stand: string) => void;
  onHelp: () => void;
}) {
  const list = p.ids.map((id) => p.conflicts.find((c) => c.id === id)).filter(Boolean) as Conflict[];
  const c = list[Math.min(p.idx, list.length - 1)];
  const sols = c ? solutions(p.plan, c) : [];
  const [choice, setChoice] = useState(0);
  useEffect(() => {
    setChoice(0);
    if (c) p.onSeen(c.id);
  }, [c?.id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'F8') {
        e.preventDefault();
        e.stopImmediatePropagation();
        p.onIdx((p.idx + (e.shiftKey ? list.length - 1 : 1)) % list.length);
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });
  if (!c) {
    return (
      <Modal title="Konflikt rozwiązany" onClose={p.onClose} width={520} footer={<button className="btn primary" onClick={p.onClose}>Zamknij</button>}>
        <p>✓ Ten konflikt już nie występuje w planie.</p>
      </Modal>
    );
  }
  const f = fById(p.plan, c.movable);
  const s = sols[choice];
  return (
    <Modal
      title={`Konflikt: ${c.kind === 'cat' ? `${f.acShort} na stanowisku ${c.stand} (kat. ${standById(c.stand)?.cat})` : c.title.replace(/^St\. \d+: /, '')}`}
      onClose={p.onClose}
      width={760}
      footer={
        <>
          <span className="muted small" style={{ flex: 1 }}>
            Esc — zamknij bez zmian
          </span>
          <button className="btn" onClick={() => p.onShow(c.flights)}>
            Pokaż na planie
          </button>
          {!p.trial && (
            <button className="btn" disabled={!s} onClick={() => s && p.onTrial(f.id, s.stand)}>
              Sprawdź w zmianie próbnej
            </button>
          )}
          <button className="btn primary" disabled={!s} onClick={() => s && p.onApply(f.id, s.stand)}>
            Zastosuj rozwiązanie
          </button>
        </>
      }
    >
      <div className="cnav">
        <span className="tag bad">
          KONFLIKT {Math.min(p.idx, list.length - 1) + 1} Z {list.length}
        </span>
        <button className="linkbtn" disabled={list.length < 2} onClick={() => p.onIdx((p.idx + list.length - 1) % list.length)}>
          ‹ poprzedni
        </button>
        ·
        <button className="linkbtn" disabled={list.length < 2} onClick={() => p.onIdx((p.idx + 1) % list.length)}>
          następny ›
        </button>
        <span className="kbd">F8</span>
      </div>
      <h5>Co się stało</h5>
      <p>{c.what}</p>
      <div className="whybox">
        <h5>Dlaczego to jest konflikt?</h5>
        <p>{c.why}</p>
        <button className="linkbtn" onClick={p.onHelp}>
          → Więcej: kategorie stanowisk i samolotów, minimalna przerwa (Pomoc, F1)
        </button>
      </div>
      <h5>Możliwe rozwiązania (system sprawdził skutki każdego z nich)</h5>
      {sols.length === 0 && <p className="muted">Brak wolnego stanowiska, które rozwiązuje ten konflikt bez nowych problemów. Rozważ zmianę godziny lotu (kontakt z przewoźnikiem).</p>}
      {sols.map((e, i) => {
        const st = standById(e.stand)!;
        return (
          <label key={e.stand} className={'sol' + (choice === i ? ' on' : '') + (e.newConflicts.length ? ' risky' : '')}>
            <input type="radio" name="sol" checked={choice === i} onChange={() => setChoice(i)} />
            <span>
              <b>
                Przenieś {f.code} na stanowisko {st.id} (kat. {st.cat})
                {i === 0 && e.newConflicts.length === 0 ? <span className="tg ok">zalecane</span> : null}
              </b>
              <small>{describeEval(e)}</small>
            </span>
          </label>
        );
      })}
      <label className="chkline">
        <input type="checkbox" checked={p.autoExplain} onChange={(e) => p.setAutoExplain(e.target.checked)} /> Zawsze pokazuj wyjaśnienie przy nowym konflikcie (tryb szkoleniowy)
      </label>
    </Modal>
  );
}

// ---------------- D-D: historia zmian i cofanie ----------------

export function HistoryDialog(p: {
  decisions: Decision[];
  plan: Plan;
  sel?: number;
  onClose: () => void;
  onRevert: (d: Decision) => void;
  onNotAvailable: (t: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'mine' | 'pub' | 'draft'>('all');
  const [sel, setSel] = useState<number | undefined>(p.sel);
  const [preview, setPreview] = useState(false);
  useEffect(() => setPreview(false), [sel]);
  const rows = p.decisions.filter((d) => (filter === 'mine' ? d.author === 'A. Nowak' : filter === 'pub' ? d.status === 'published' : filter === 'draft' ? d.status === 'draft' : true));
  const d = p.decisions.find((x) => x.id === sel);

  // podgląd skutków cofnięcia
  let after: Plan | null = null;
  if (d && d.ops.length) {
    after = p.plan;
    for (const op of d.ops) {
      if (op.stand) after = after.map((f) => (f.id === op.id ? { ...f, stand: op.stand![0] } : f));
      if (op.gate) after = after.map((f) => (f.id === op.id ? { ...f, gate: op.gate![0] } : f));
    }
  }
  const before = findConflicts(p.plan);
  const newC = after ? findConflicts(after).filter((c) => !before.some((b) => b.id === c.id)) : [];
  const eff = after ? diffEffects(p.plan, after) : null;
  const gateFree = (() => {
    if (!d || !after) return true;
    const op = d.ops.find((o) => o.gate);
    if (!op) return true;
    const f = fById(after, op.id);
    return !after.some((x) => x.id !== f.id && x.gate === f.gate && x.start < f.end && f.start < x.end);
  })();
  const canRevert = d && d.ops.length > 0 && !d.reverted;

  return (
    <Modal
      title="Historia zmian — 16.11.2026"
      onClose={p.onClose}
      width={820}
      footer={
        <>
          <span className="muted small" style={{ flex: 1 }}>
            Cofnięcie też trafia do historii i można je odwrócić.
          </span>
          <button className="btn" onClick={p.onClose}>
            Anuluj
          </button>
          <button className="btn" disabled={!canRevert} onClick={() => setPreview(true)}>
            Podejrzyj skutki cofnięcia
          </button>
          <button
            className="btn danger"
            disabled={!d}
            onClick={() => {
              if (!d) return;
              if (!canRevert) return p.onNotAvailable(d.reverted ? 'Ta decyzja została już cofnięta.' : 'Tę decyzję (zmiana zasobu) cofa się w menu Plan → Wyłącz stanowisko / bramkę.');
              p.onRevert(d);
            }}
          >
            Cofnij tę zmianę
          </button>
        </>
      }
    >
      <div className="tabs small">
        {(
          [
            ['all', 'Wszystkie'],
            ['mine', 'Moje'],
            ['pub', 'Opublikowane'],
            ['draft', 'Szkice'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={'tab' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>
            {l}
          </button>
        ))}
      </div>
      <table className="hist">
        <thead>
          <tr>
            <th>Godz.</th>
            <th>Decyzja</th>
            <th>Autor</th>
            <th>Stan</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={(sel === r.id ? 'sel ' : '') + (r.reverted ? 'reverted' : '')} onClick={() => setSel(r.id)}>
              <td>{hm(r.time)}</td>
              <td>{r.text}</td>
              <td>{r.author}</td>
              <td>{r.reverted ? 'cofnięta' : r.status === 'draft' ? 'szkic — nieopublikowana' : `opublikowana${r.acks ? ' · potwierdzenia ✓' : ''}`}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="muted">
                Brak decyzji w tym widoku.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {!d && <p className="muted small">Zaznacz decyzję na liście, aby zobaczyć, co się stanie po jej cofnięciu.</p>}
      {d && d.status === 'published' && canRevert && !preview && (
        <div className="warnbox">
          <b>
            Cofnięcie zmiany z {hm(d.time)}: {d.text}
          </b>
          <p>
            Ta zmiana została już wysłana do pracowników{eff?.pax ? ' i pasażerów lotu' : ''}. Po cofnięciu system sam wyśle im nową wiadomość, a pracownicy muszą ją potwierdzić.
            <br />
            Zmiany zależne: brak. {d.ops.some((o) => o.gate) ? (gateFree ? `Bramka ${d.ops.find((o) => o.gate)!.gate![0]} jest wolna (sprawdzono).` : 'Uwaga: bramka jest zajęta!') : ''}
          </p>
        </div>
      )}
      {d && d.status === 'draft' && (
        <div className="infobox">
          <b>Szkic — nieopublikowany</b>
          <p>Tę zmianę widzisz tylko Ty. Cofnięcie nikogo nie powiadomi.</p>
        </div>
      )}
      {d && !canRevert && d.status === 'published' && (
        <div className="infobox">
          <p>{d.reverted ? 'Ta decyzja została już cofnięta.' : 'To zmiana zasobu (wyłączenie stanowiska) — nie cofa się jej z historii.'}</p>
        </div>
      )}
      {d && preview && after && eff && (
        <div className="infobox">
          <b>Podgląd: co się stanie po cofnięciu</b>
          <p>
            {changedFlights(p.plan, after)
              .map((f) => {
                const o = fById(p.plan, f.id);
                return o.gate !== f.gate ? `${f.code} wróci na bramkę ${f.gate}${gateFree ? ' (wolna ✓)' : ' (zajęta!)'}` : `${f.code} wróci na stanowisko ${f.stand ?? '— (bez przydziału)'}`;
              })
              .join('; ')}{' '}
            · nowe konflikty: {newC.length ? newC.map((c) => `${c.title} (${hm(c.at)})`).join(', ') : '0'} · zmiany zależne: brak.
            <br />
            Powiadomienie dostanie {eff.workers} pracowników (muszą potwierdzić){eff.pax ? ` i ok. ${eff.pax} pasażerów śledzących lot` : ''}.
          </p>
        </div>
      )}
    </Modal>
  );
}

// ---------------- połączenie telefoniczne z pracownikiem ----------------

export function CallDialog({ worker, onEnd }: { worker: { name: string; role: string }; onEnd: (talked: boolean) => void }) {
  const [sec, setSec] = useState(-2);
  useEffect(() => {
    const i = window.setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, []);
  const connected = sec >= 0;
  return (
    <div className="modal-back">
      <div className="callbox">
        <div className="callav">{worker.name.split(' ').pop()![0]}</div>
        <div className="muted">{connected ? `Połączono · 00:${String(sec).padStart(2, '0')}` : 'Łączenie…'}</div>
        <h3>{worker.name}</h3>
        <div className="muted">{worker.role} · telefon służbowy</div>
        {connected && <p className="small">Rozmowa: „Holowałem samolot, nie mogłem spojrzeć na telefon. Przyjąłem — bramka 5.”</p>}
        <button className="hangup" onClick={() => onEnd(connected)}>
          Rozłącz
        </button>
      </div>
    </div>
  );
}

// ---------------- słowniczek pojęć ----------------

export function GlossaryDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Pomoc — słowniczek pojęć (F1)" onClose={onClose} width={700} footer={<button className="btn primary" onClick={onClose}>Zamknij</button>}>
      <dl className="gloss">
        {Object.values(GLOSSARY).map((g) => (
          <React.Fragment key={g.term}>
            <dt>{g.term}</dt>
            <dd>{g.text}</dd>
          </React.Fragment>
        ))}
      </dl>
    </Modal>
  );
}

// ---------------- potwierdzenie publikacji ----------------

export function PublishDialog({ from, to, onClose, onPublish }: { from: Plan; to: Plan; onClose: () => void; onPublish: () => void }) {
  const ch = changedFlights(from, to);
  const eff = diffEffects(from, to);
  const cs = findConflicts(to);
  return (
    <Modal
      title={`Opublikować ${ch.length} zmian(ę)?`}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Anuluj
          </button>
          <button className="btn primary" autoFocus onClick={onPublish}>
            Opublikuj
          </button>
        </>
      }
    >
      <ul>
        {ch.map((f) => {
          const o = fById(from, f.id);
          return (
            <li key={f.id}>
              <b>{f.code}</b>: {o.stand !== f.stand ? `stanowisko ${o.stand ?? '—'} → ${f.stand}` : ''}
              {o.gate !== f.gate ? ` bramka ${o.gate ?? '—'} → ${f.gate}` : ''}
            </li>
          );
        })}
      </ul>
      <p>
        Powiadomienie dostanie <b>{eff.workers} pracowników</b> (każdy musi potwierdzić){eff.pax ? <> i ok. <b>{eff.pax} pasażerów</b></> : null}.
      </p>
      {cs.length > 0 && <div className="warnbox">W planie nadal są konflikty ({cs.length}). Możesz opublikować, ale warto je najpierw rozwiązać.</div>}
    </Modal>
  );
}

// ---------------- zgłoszenie od pracownika ----------------

export function ReportDialog({
  report,
  onClose,
  onReply,
  onHistory,
}: {
  report: { title: string; time: number; who: string; category: string; transcript: string; history?: number; reply?: string };
  onClose: () => void;
  onReply: (t: string) => void;
  onHistory: (sel: number) => void;
}) {
  const [txt, setTxt] = useState(report.reply ?? (report.history ? 'Przyjąłem, wracamy z LO 3921 na bramkę 5. Potwierdź na telefonie.' : 'Drugi GPU w drodze, będzie za 10 min.'));
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!play) return;
    const t = window.setTimeout(() => setPlay(false), 4000);
    return () => clearTimeout(t);
  }, [play]);
  return (
    <Modal
      title={`Zgłoszenie: ${report.title} · ${hm(report.time)}`}
      onClose={onClose}
      width={600}
      footer={
        <>
          {report.history && (
            <button className="btn" style={{ marginRight: 'auto' }} onClick={() => onHistory(report.history!)}>
              Otwórz historię zmian tego lotu
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Zamknij
          </button>
          <button className="btn primary" onClick={() => onReply(txt)}>
            Wyślij odpowiedź
          </button>
        </>
      }
    >
      <p>
        <b>Zgłasza:</b> {report.who} · kategoria: <b>{report.category}</b>
      </p>
      <p>
        <button className="btn sm" onClick={() => setPlay(true)}>
          {play ? '■ Odtwarzam…' : '▶ Odsłuchaj notatkę głosową (0:04)'}
        </button>{' '}
        <span className="muted small">Transkrypcja: „{report.transcript}”</span>
      </p>
      {report.history && (
        <div className="infobox">
          <p>Lot LO 3921 trafił na tę bramkę decyzją z historii zmian. Cofnięcie tej decyzji przywróci poprzednią bramkę i automatycznie powiadomi pracowników.</p>
        </div>
      )}
      <label className="small" style={{ display: 'block', marginTop: 10 }}>
        Odpowiedź (pracownik dostanie ją jako krótką wibrację i komunikat):
      </label>
      <textarea className="ta" value={txt} onChange={(e) => setTxt(e.target.value)} />
    </Modal>
  );
}
