import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Conflict,
  Flight,
  Plan,
  STANDS,
  basePlan,
  changedFlights,
  describeChange,
  diffEffects,
  evalMove,
  fById,
  findConflicts,
  hm,
  moveFlight,
  setGate,
  standById,
  standName,
} from './model';
import Timeline from './Timeline';
import { HintBubble, TOUR, Tour } from './Guide';
import { ConflictDialog, HistoryDialog, CallDialog, GlossaryDialog, PublishDialog, ReportDialog, Decision, Op } from './Dialogs';
import { Term, Toasts, useFitScale, useToasts } from '../ui';

export const WIN_W = 1440;
export const WIN_H = 880;

export interface AckGroup {
  id: number;
  title: string;
  sentAt: number;
  workers: { name: string; role: string; ok: boolean; at?: number; how?: string }[];
  stubborn?: string; // pracownik, który nie potwierdzi sam (zadanie 3)
  reminded?: number;
}

interface Trial {
  base: Plan;
  steps: { label: string; sub: string; plan: Plan }[];
}

type Dialog =
  | { type: 'conflict'; ids: string[]; idx: number }
  | { type: 'history'; sel?: number }
  | { type: 'call'; ack: number; worker: string }
  | { type: 'glossary' }
  | { type: 'publish' }
  | { type: 'report'; id: number }
  | null;

export interface DispatcherProps {
  tourSeen: boolean;
  onTourSeen: () => void;
  onExit: () => void;
}

export interface Report {
  id: number;
  title: string;
  time: number;
  who: string;
  category: string;
  transcript: string;
  reply?: string;
  closed?: boolean;
  history?: number; // decyzja, którą warto cofnąć
}

let ackSeq = 10;
let decSeq = 100;
let repSeq = 10;

/** Stan początkowy dnia: 08:50, plan bez opóźnień — zdarzenia pojawiają się później same. */
function setup() {
  const plan = basePlan().map((f) =>
    f.id === 'LO3921'
      ? { ...f, start: f.origStart!, end: f.origEnd!, delay: undefined, origStart: undefined, origEnd: undefined }
      : f.id === 'PS0841'
      ? { ...f, ac: 'Boeing 737-800', acShort: 'B738', cat: 'C' as const, span: 35.8, prevAc: undefined }
      : f,
  );
  const clock = 8 * 60 + 50;
  const acks: AckGroup[] = [
    {
      id: 1,
      title: 'St. 12 → 7 (FR 1902)',
      sentAt: 8 * 60 + 42,
      workers: [
        { name: 'T. Mazur', role: 'obsługa płyty', ok: true, at: 8 * 60 + 43 },
        { name: 'E. Wójcik', role: 'obsługa bramki', ok: true, at: 8 * 60 + 44 },
      ],
    },
  ];
  const decisions: Decision[] = [
    { id: 1, time: 8 * 60 + 42, text: 'FR 1902: stanowisko 12 → 7', author: 'A. Nowak', status: 'published', acks: 1, ops: [{ id: 'FR1902', stand: ['12', '7'] }] },
    { id: 2, time: 8 * 60 + 5, text: 'W6 1101: przydzielono stanowisko 2', author: 'A. Nowak', status: 'published', ops: [{ id: 'W61101', stand: [null, '2'] }] },
    { id: 3, time: 7 * 60 + 40, text: 'Wyłączono stanowisko 4 (awaria GPU od 09:40)', author: 'J. Zieliński', status: 'published', ops: [] },
  ];
  const reports: Report[] = [
    {
      id: 1,
      title: 'St. 4: awaria zasilacza GPU',
      time: 8 * 60 + 40,
      who: 'M. Wiśniewski, obsługa płyty, zespół B',
      category: 'Awaria sprzętu',
      transcript: 'GPU na czwórce nie odpala, potrzebny drugi.',
    },
  ];
  return { plan, clock, acks, decisions, reports };
}

export default function Dispatcher({ tourSeen, onTourSeen, onExit }: DispatcherProps) {
  const init = useMemo(() => setup(), []);
  const [plan, setPlan] = useState<Plan>(init.plan);
  const [published, setPublished] = useState<Plan>(init.plan);
  const [decisions, setDecisions] = useState<Decision[]>(init.decisions);
  const [acks, setAcks] = useState<AckGroup[]>(init.acks);
  const [undo, setUndo] = useState<{ label: string; plan: Plan }[]>([]);
  const [redo, setRedo] = useState<{ label: string; plan: Plan }[]>([]);
  const [status, setStatus] = useState<{ text: string; undoable: 'undo' | 'redo' | null } | null>(null);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [trialView, setTrialView] = useState<'before' | 'after' | 'both'>('after');
  const [tab, setTab] = useState<'stand' | 'gate' | 'list'>('stand');
  const [banner, setBanner] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [popover, setPopover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [explained, setExplained] = useState<Set<string>>(new Set());
  const [training, setTraining] = useState(true);
  const [autoExplain, setAutoExplain] = useState(true);
  const [tour, setTour] = useState<number | null>(tourSeen ? null : 0);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ schengen: true, non: true, onlyConflicts: false });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [clock, setClock] = useState(init.clock);
  const [reports, setReports] = useState<Report[]>(init.reports);
  const [trialHelpOpen, setTrialHelpOpen] = useState(true);
  const { toasts, push } = useToasts();
  const scale = useFitScale(WIN_W, WIN_H + 60, 6, 1.4);
  const winRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const view = trial ? (trial.steps.length ? trial.steps[trial.steps.length - 1].plan : trial.base) : plan;
  const conflicts = useMemo(() => findConflicts(view), [view]);
  const liveConflicts = useMemo(() => findConflicts(plan), [plan]);
  const baseConflicts = useMemo(() => (trial ? findConflicts(trial.base) : []), [trial]);
  const unpublished = useMemo(() => changedFlights(published, plan), [published, plan]);
  const delayed = plan.find((f) => f.delay);
  const delayConflicts = delayed ? liveConflicts.filter((c) => c.flights.includes(delayed.id)) : [];

  // zegar symulacji: +1 min co 20 s
  useEffect(() => {
    const i = window.setInterval(() => setClock((c) => c + 1), 20000);
    return () => clearInterval(i);
  }, []);

  // ---------------- symulacja zdarzeń dnia ----------------
  // Zdarzenia przychodzą same, po kolei: opóźnienie LO 3921 → podmiana samolotu PS 0841 →
  // zmiana bramki przez drugiego dyspozytora → zgłoszenie awarii czytnika przy bramce 2.
  // Kolejne zdarzenie czeka, aż poprzednie zostanie obsłużone (albo minie ok. 2 min),
  // i nigdy nie przerywa otwartego okna ani zmiany próbnej.
  const [stage, setStage] = useState(0);
  const lastEvent = useRef(Date.now());
  const forceNext = useRef(false);
  const colleagueDec = useRef<number | null>(null);
  const stubbornUsed = useRef(false);
  const sim = useRef({ plan, published, trial, dialog, tour, unpublished: 0, handled: false, clock });
  sim.current = {
    plan,
    published,
    trial,
    dialog,
    tour,
    unpublished: unpublished.length,
    clock,
    handled:
      stage === 1
        ? !delayConflicts.length && !unpublished.length
        : stage === 2
        ? !liveConflicts.some((c) => c.flights.includes('PS0841')) && !unpublished.length
        : true,
  };
  useEffect(() => {
    const i = window.setInterval(() => {
      const s = sim.current;
      if (s.tour !== null || s.trial || s.dialog) return;
      const since = (Date.now() - lastEvent.current) / 1000;
      const ready = forceNext.current || (stage === 0 ? since > 4 : stage === 3 ? since > 15 : (s.handled && since > 12) || since > 120);
      if (!ready || stage >= 4) return;
      forceNext.current = false;
      lastEvent.current = Date.now();
      if (stage === 0) {
        const upd = (p: Plan) => p.map((f) => (f.id === 'LO3921' ? { ...f, delay: 40, origStart: f.start, origEnd: f.end, start: f.start + 40, end: f.end + 40 } : f));
        setPlan(upd);
        setPublished(upd);
        setBanner(null);
        push('Komunikat przewoźnika LOT: LO 3921 z Frankfurtu opóźniony o 40 min.', 'warn');
      } else if (stage === 1) {
        const upd = (p: Plan) =>
          p.map((f) => (f.id === 'PS0841' ? { ...f, ac: 'Boeing 767-300', acShort: 'B767', cat: 'D' as const, span: 47.6, prevAc: 'Boeing 737-800' } : f));
        setPlan(upd);
        setPublished(upd);
        setBanner(null);
        push('Komunikat przewoźnika: PS 0841 poleci innym samolotem (B737 → B767).', 'warn');
      } else if (stage === 2) {
        const f = fById(s.plan, 'LO3921');
        const to = f.gate === 2 ? 3 : 2;
        const upd = (p: Plan) => setGate(p, 'LO3921', to);
        setPlan(upd);
        setPublished(upd);
        const id = decSeq++;
        const ack = ackSeq++;
        colleagueDec.current = id;
        setDecisions((d) => [
          { id, time: s.clock, text: `LO 3921: bramka ${f.gate} → ${to}`, author: 'J. Zieliński', status: 'published', acks: ack, ops: [{ id: 'LO3921', gate: [f.gate, to] }] },
          ...d,
        ]);
        setAcks((a) => [{ id: ack, title: `Bramka ${f.gate} → ${to} (LO 3921)`, sentAt: s.clock, workers: f.workers.map((w) => ({ ...w, ok: false })) }, ...a]);
        push(`J. Zieliński (dyspozytor, terminal) opublikował zmianę: LO 3921 bramka ${f.gate} → ${to}.`, 'info');
      } else if (stage === 3) {
        const g = fById(s.plan, 'LO3921').gate;
        const id = repSeq++;
        setReports((r) => [
          {
            id,
            title: `Bramka ${g}: nie działa czytnik kart pokładowych`,
            time: s.clock,
            who: 'J. Kowalski, obsługa bramki',
            category: 'Awaria sprzętu',
            transcript: `Czytnik na bramce ${g} nie czyta kart, a o 10:20 mamy boarding LO 3921 do Frankfurtu. Technik mówi, że do 11:00 nie da rady.`,
            history: colleagueDec.current ?? undefined,
          },
          ...r,
        ]);
        push(`Nowe zgłoszenie od pracownika: bramka ${g} — nie działa czytnik kart pokładowych.`, 'warn');
      }
      setStage((x) => x + 1);
    }, 1000);
    return () => clearInterval(i);
  }, [stage]);

  // automatyczne otwieranie wyjaśnień nowych konfliktów (tryb szkoleniowy)
  const prevIds = useRef<Set<string>>(new Set(liveConflicts.map((c) => c.id)));
  useEffect(() => {
    // tylko konflikty, których jeszcze w tej sesji nie było (cofnięcie nie otwiera okna ponownie)
    // konflikty wynikające z opóźnienia mają własny pasek zdarzenia — tam zaczyna się ich obsługa
    const fresh = liveConflicts.filter((c) => !prevIds.current.has(c.id) && !c.flights.some((id) => fById(plan, id).delay));
    liveConflicts.forEach((c) => prevIds.current.add(c.id));
    if (fresh.length && training && autoExplain && !dialog && !trial) {
      const ids = liveConflicts.map((c) => c.id);
      setDialog({ type: 'conflict', ids, idx: ids.indexOf(fresh[0].id) });
    }
  }, [liveConflicts]);

  // potwierdzenia pracowników napływają po kolei
  useEffect(() => {
    const i = window.setInterval(() => {
      setAcks((gs) => {
        let changed = false;
        const out = gs.map((g) => {
          if (changed) return g;
          const w = g.workers.find((x) => !x.ok && x.name !== g.stubborn);
          if (!w) return g;
          changed = true;
          return { ...g, workers: g.workers.map((x) => (x === w ? { ...x, ok: true, at: clockRef.current } : x)) };
        });
        return changed ? out : gs;
      });
    }, 750);
    return () => clearInterval(i);
  }, []);
  const clockRef = useRef(clock);
  clockRef.current = clock;

  const flash = (ids: string[]) => {
    setHighlight(new Set(ids));
    window.setTimeout(() => setHighlight(new Set()), 4200);
  };

  // ------------- akcje -------------

  const startTrial = (firstMove?: { id: string; stand: string }) => {
    const base = plan;
    const t: Trial = { base, steps: [] };
    if (firstMove) {
      const np = moveFlight(base, firstMove.id, firstMove.stand);
      t.steps.push({ label: describeChange(base, np), sub: 'z okna wyjaśnienia konfliktu', plan: np });
    }
    setTrial(t);
    setTrialView('after');
    setPopover(null);
    setDialog(null);
    setBanner(null);
  };

  const applyMove = (id: string, stand: string, sub = 'wybrane ręcznie') => {
    setPopover(null);
    const f = fById(view, id);
    if (f.stand === stand) return;
    if (trial) {
      const cur = view;
      const np = moveFlight(cur, id, stand);
      setTrial({ ...trial, steps: [...trial.steps, { label: describeChange(cur, np), sub, plan: np }] });
      return;
    }
    const np = moveFlight(plan, id, stand);
    const label = describeChange(plan, np);
    setUndo((u) => [...u, { label, plan }]);
    setRedo([]);
    setPlan(np);
    setStatus({ text: `Ostatnia decyzja (${hm(clock)}): ${label}`, undoable: 'undo' });
    setDecisions((d) => [{ id: decSeq++, time: clock, text: label, author: 'A. Nowak', status: 'draft', ops: opsFrom(plan, np) }, ...d]);
    setBanner(null);
  };

  const opsFrom = (a: Plan, b: Plan): Op[] =>
    changedFlights(a, b).map((f) => {
      const o = fById(a, f.id);
      const op: Op = { id: f.id };
      if (o.stand !== f.stand) op.stand = [o.stand, f.stand];
      if (o.gate !== f.gate) op.gate = [o.gate, f.gate!];
      return op;
    });

  const doUndo = () => {
    if (trial) {
      if (trial.steps.length) {
        setTrial({ ...trial, steps: trial.steps.slice(0, -1) });
        push('Usunięto ostatni krok zmiany próbnej.');
      }
      return;
    }
    const last = undo[undo.length - 1];
    if (last) {
      setRedo((r) => [...r, { label: last.label, plan }]);
      setUndo((u) => u.slice(0, -1));
      setPlan(last.plan);
      setDecisions((d) => {
        const i = d.findIndex((x) => x.status === 'draft' && x.text === last.label);
        return i < 0 ? d : d.filter((_, j) => j !== i);
      });
      setStatus({ text: `Cofnięto: ${last.label}`, undoable: 'redo' });
      return;
    }
    const lastPub = decisions.find((d) => d.status === 'published' && d.ops.length && !d.reverted);
    if (lastPub) {
      push('Ta decyzja jest już opublikowana — cofnij ją w historii zmian (pracownicy dostaną powiadomienie).', 'warn');
      setDialog({ type: 'history', sel: lastPub.id });
    }
  };

  const doRedo = () => {
    if (trial) return;
    const last = redo[redo.length - 1];
    if (!last) return;
    setUndo((u) => [...u, { label: last.label, plan }]);
    setRedo((r) => r.slice(0, -1));
    setPlan(last.plan);
    setDecisions((d) => [{ id: decSeq++, time: clock, text: last.label, author: 'A. Nowak', status: 'draft', ops: opsFrom(plan, last.plan) }, ...d]);
    setStatus({ text: `Ostatnia decyzja (${hm(clock)}): ${last.label}`, undoable: 'undo' });
  };

  const publish = (from: Plan, to: Plan, opts: { title?: string; text?: string; stubborn?: string; revertOf?: number } = {}) => {
    const changed = changedFlights(from, to);
    if (!changed.length) {
      push('Brak zmian do opublikowania.');
      return;
    }
    const text = opts.text ?? describeChange(from, to);
    const eff = diffEffects(from, to);
    const people = new Map<string, string>();
    changed.forEach((f) => f.workers.forEach((w) => people.set(w.name, w.role)));
    const id = ackSeq++;
    const title =
      opts.title ??
      changed
        .map((f) => {
          const o = fById(from, f.id);
          if (o.stand !== f.stand) return `St. ${o.stand ?? '—'} → ${f.stand} (${f.code})`;
          return `Bramka ${o.gate} → ${f.gate} (${f.code})`;
        })
        .join(', ');
    setAcks((a) => [{ id, title, sentAt: clock, workers: [...people].map(([name, role]) => ({ name, role, ok: false })), stubborn: opts.stubborn }, ...a]);
    setDecisions((d) => [
      { id: decSeq++, time: clock, text, author: 'A. Nowak', status: 'published', acks: id, ops: opsFrom(from, to), revertOf: opts.revertOf },
      ...d.filter((x) => x.status !== 'draft').map((x) => (x.id === opts.revertOf ? { ...x, reverted: true } : x)),
    ]);
    setPlan(to);
    setPublished(to);
    setUndo([]);
    setRedo([]);
    setBanner(`${hm(clock)} · ${text}. Powiadomienie wysłane do ${people.size} pracowników${eff.pax ? ` i ~${eff.pax} pasażerów` : ''}.`);
    setStatus({ text: `Ostatnia decyzja (${hm(clock)}): ${text}`, undoable: 'undo' });
  };

  const commitTrial = () => {
    if (!trial) return;
    const to = view;
    if (!changedFlights(trial.base, to).length) {
      push('Zmiana próbna nie zawiera żadnych przeniesień — nie ma czego publikować.', 'warn');
      return;
    }
    const pending = changedFlights(published, trial.base).length;
    setTrial(null);
    publish(pending ? published : trial.base, to);
  };

  const discardTrial = () => {
    setTrial(null);
    push('Odrzucono zmianę próbną. Plan obowiązujący się nie zmienił.');
  };

  const revertDecision = (d: Decision) => {
    let np = plan;
    for (const op of d.ops) {
      if (op.stand) np = np.map((f) => (f.id === op.id ? { ...f, stand: op.stand![0] } : f));
      if (op.gate) np = np.map((f) => (f.id === op.id ? { ...f, gate: op.gate![0] } : f));
    }
    if (d.status === 'draft') {
      setPlan(np);
      setDecisions((x) => x.filter((y) => y.id !== d.id));
      setStatus({ text: `Cofnięto szkic: ${d.text}`, undoable: null });
      setDialog(null);
      return;
    }
    const inv = d.text
      .replace(/(\S+) → (\S+)/g, '$2 → $1')
      .replace('przydzielono stanowisko', 'cofnięto przydział stanowiska');
    setDialog(null);
    publish(published, np, {
      text: `cofnięto „${d.text}” — ${inv.split(':').slice(1).join(':').trim()}`,
      title: d.ops[0]?.gate ? `Bramka ${d.ops[0].gate[1]} → ${d.ops[0].gate[0]} (${fById(plan, d.ops[0].id).code}, cofn.)` : undefined,
      stubborn: !stubbornUsed.current && d.ops.some((o) => o.id === 'LO3921') ? ((stubbornUsed.current = true), 'M. Wiśniewski') : undefined,
      revertOf: d.id,
    });
  };

  const openExplain = (id: string) => {
    const ids = conflicts.map((c) => c.id);
    setDialog({ type: 'conflict', ids, idx: Math.max(0, ids.indexOf(id)) });
  };

  const nextConflict = () => {
    if (!conflicts.length) return push('Brak konfliktów w planie ✓', 'ok');
    const ids = conflicts.map((c) => c.id);
    if (dialog?.type === 'conflict') setDialog({ ...dialog, ids, idx: (dialog.idx + 1) % ids.length });
    else setDialog({ type: 'conflict', ids, idx: 0 });
  };

  const checkPlan = () => {
    flash(conflicts.flatMap((c) => c.flights));
    push(conflicts.length ? `Sprawdzono plan: ${conflicts.length} konflikt(y). Zaznaczono je na planie.` : 'Sprawdzono plan: brak konfliktów ✓', conflicts.length ? 'warn' : 'ok');
  };

  const notAvailable = () => push('Ta funkcja nie jest dostępna w prototypie.', 'info');

  // ------------- skróty klawiszowe -------------
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (tour !== null) return;
      const tag = (e.target as HTMLElement).tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';
      const c = e.ctrlKey || e.metaKey;
      if (c && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        if (!dialog) doUndo();
      } else if (c && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (!dialog) doRedo();
      } else if (c && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setDialog({ type: 'history' });
      } else if (c && e.key.toLowerCase() === 't') {
        e.preventDefault();
        if (!trial) startTrial();
      } else if (c && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (c && e.key === 'Enter') {
        e.preventDefault();
        if (trial) commitTrial();
        else if (unpublished.length) setDialog({ type: 'publish' });
      } else if (e.key === 'F8') {
        e.preventDefault();
        nextConflict();
      } else if (e.key === 'F1') {
        e.preventDefault();
        setDialog({ type: 'glossary' });
      } else if (e.key === 'F5') {
        e.preventDefault();
        checkPlan();
      } else if (e.key === 'Escape') {
        setPopover(null);
        setMenu(null);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // ------------- wskazówka „następny krok” (tryb szkoleniowy) -------------
  const hint = useMemo(() => {
    if (!training || tour !== null || dialog || popover || menu) return null;
    let h: { key: string; target: string; title: string; text: string } | null = null;
    if (trial) {
      const baseIds = new Set(baseConflicts.map((c) => c.id));
      const fresh = conflicts.filter((c) => !baseIds.has(c.id));
      if (fresh.length && trial.steps.length)
        h = {
          key: 'trial-new-' + fresh[0].id,
          target: 'step-remove',
          title: 'Ten krok spowodował nowy konflikt',
          text: `Po przeniesieniu pojawił się konflikt o ${hm(fresh[0].at)} (${standById(fresh[0].stand)?.label}). Usuń ten krok i spróbuj innego stanowiska — w okienku przy każdym stanowisku widać, czy jest wolne.`,
        };
      else if (conflicts.length)
        h = {
          key: 'trial-move-' + conflicts[0].id,
          target: `flight-${conflicts[0].movable}`,
          title: trial.steps.length ? 'Następny krok: kolejny konflikt' : 'Następny krok: przenieś lot',
          text: `Kliknij czerwony lot ${fById(view, conflicts[0].movable).code} i wybierz stanowisko oznaczone „✓ bez konfliktów”. Plan obowiązujący się nie zmieni — to tylko próba.`,
        };
      else
        h = {
          key: 'trial-commit',
          target: 'btn-commit',
          title: 'Plan bez konfliktów — możesz zatwierdzić',
          text: 'Sprawdź po prawej, kogo trzeba powiadomić. „Zatwierdź i opublikuj” wyśle zmianę do pracowników i pasażerów.',
        };
    } else if (delayConflicts.length)
      h = {
        key: 'alert',
        target: 'btn-replan',
        title: 'Zacznij tutaj',
        text: `Opóźnienie ${delayed!.code} koliduje z kolejnym lotem. Kliknij „Przeplanuj w zmianie próbnej” — sprawdzisz skutki, zanim ktokolwiek zobaczy zmianę.`,
      };
    else if (reports.some((r) => r.history && !r.closed && fById(plan, 'LO3921').gate !== 5 && !decisions.find((d) => d.id === r.history)?.reverted)) {
      const r = reports.find((x) => x.history && !x.closed)!;
      h = {
        key: 'report-' + r.id,
        target: `report-open-${r.id}`,
        title: 'Zgłoszenie od pracownika',
        text: 'Przy bramce, z której odlatuje LO 3921, nie działa czytnik kart. Otwórz zgłoszenie — stamtąd przejdziesz do historii zmian i cofniesz przeniesienie lotu na tę bramkę.',
      };
    } else if (liveConflicts.some((c) => !explained.has(c.id))) {
      const c = liveConflicts.find((x) => !explained.has(x.id))!;
      h = { key: 'explain-' + c.id, target: `explain-${c.id}`, title: 'Nowy konflikt', text: 'Kliknij „Wyjaśnij”, aby zobaczyć, skąd wziął się konflikt i jakie są możliwe rozwiązania.' };
    } else if (unpublished.length)
      h = {
        key: 'publish-' + unpublished.length,
        target: 'btn-publish',
        title: 'Zmiana nie jest jeszcze opublikowana',
        text: 'Zmiana jest widoczna tylko u Ciebie. Kliknij „Opublikuj zmiany”, aby trafiła do pracowników. Jeśli coś jest nie tak — Ctrl+Z cofa ostatnią decyzję.',
      };
    else {
      const g = acks.find((a) => a.workers.some((w) => !w.ok) && a.workers.filter((w) => !w.ok).every((w) => w.name === a.stubborn));
      if (g)
        h = {
          key: 'ack-' + g.id + (g.reminded ? '-r' : ''),
          target: g.reminded ? `ack-call-${g.id}` : `ack-remind-${g.id}`,
          title: 'Nie wszyscy potwierdzili zmianę',
          text: g.reminded
            ? 'Przypomnienie nie pomogło. Zadzwoń do pracownika — może mieć zajęte ręce.'
            : `Brakuje potwierdzenia od: ${g.workers.filter((w) => !w.ok).map((w) => `${w.name} (${w.role})`).join(', ')}. Wyślij przypomnienie (wibracja).`,
        };
      else if (liveConflicts.length) {
        const c = liveConflicts[0];
        h = { key: 'left-' + c.id, target: `card-${c.id}`, title: 'W planie został konflikt', text: 'Kliknij „Wyjaśnij”, żeby zobaczyć propozycje rozwiązania, albo kliknij lot na planie, żeby go przenieść.' };
      }
    }
    if (h && dismissed.has(h.key)) return null;
    return h;
  }, [training, tour, dialog, popover, menu, trial, conflicts, baseConflicts, delayConflicts, liveConflicts, explained, unpublished, acks, dismissed, view, reports, decisions, plan]);

  // ------------- render pomocnicze -------------

  const dimFn = (f: Flight) =>
    (!filters.schengen && f.schengen) || (!filters.non && !f.schengen) || (filters.onlyConflicts && !conflicts.some((c) => c.flights.includes(f.id)));

  const menus: Record<string, { label: string; key?: string; act?: () => void; check?: boolean; sep?: boolean }[]> = {
    Plik: [
      { label: 'Otwórz plan dnia…', act: notAvailable },
      { label: 'Importuj rozkład lotów…', act: notAvailable },
      { label: 'Eksportuj plan (PDF/CSV)', act: notAvailable },
      { label: 'Drukuj', key: 'Ctrl+P', act: notAvailable },
      { sep: true, label: '' },
      { label: 'Wyloguj (wróć do menu prototypu)', act: onExit },
    ],
    Edycja: [
      { label: trial ? 'Cofnij krok próbny' : 'Cofnij', key: 'Ctrl+Z', act: doUndo },
      { label: 'Ponów', key: 'Ctrl+Y', act: doRedo },
      { label: 'Historia zmian…', key: 'Ctrl+H', act: () => setDialog({ type: 'history' }) },
      { sep: true, label: '' },
      { label: 'Znajdź lot…', key: 'Ctrl+F', act: () => searchRef.current?.focus() },
    ],
    Widok: [
      { label: 'Stanowiska postojowe', check: tab === 'stand', act: () => setTab('stand') },
      { label: 'Bramki', check: tab === 'gate', act: () => setTab('gate') },
      { label: 'Lista lotów', check: tab === 'list', act: () => setTab('list') },
      { sep: true, label: '' },
      { label: 'Filtry i legenda', check: filtersOpen, act: () => setFiltersOpen((v) => !v) },
      { label: 'Tryb szkoleniowy (wskazówki, wyjaśnienia)', check: training, act: () => setTraining((v) => !v) },
    ],
    Plan: [
      { label: 'Nowa zmiana próbna', key: 'Ctrl+T', act: () => !trial && startTrial() },
      { label: 'Sprawdź konflikty', key: 'F5', act: checkPlan },
      { label: 'Wyłącz stanowisko / bramkę…', act: notAvailable },
      { sep: true, label: '' },
      { label: trial ? 'Zatwierdź i opublikuj' : 'Opublikuj zmiany', key: 'Ctrl+Enter', act: () => (trial ? commitTrial() : setDialog({ type: 'publish' })) },
    ],
    Konflikty: [
      { label: 'Następny konflikt', key: 'F8', act: nextConflict },
      { label: 'Zaznacz wszystkie konflikty na planie', act: checkPlan },
      { label: 'Zawsze otwieraj wyjaśnienie nowego konfliktu', check: autoExplain, act: () => setAutoExplain((v) => !v) },
    ],
    Komunikacja: [
      { label: 'Wiadomość do pracowników…', act: notAvailable },
      { label: 'Status potwierdzeń', act: () => flash([]) },
      { label: 'Zgłoszenia od pracowników', act: () => reports[0] && setDialog({ type: 'report', id: reports[0].id }) },
      { label: 'Komunikat dla pasażerów…', act: notAvailable },
    ],
    Pomoc: [
      { label: 'Przewodnik po oknie', act: () => setTour(0) },
      { label: 'Słowniczek pojęć', key: 'F1', act: () => setDialog({ type: 'glossary' }) },
      { sep: true, label: '' },
      {
        label: stage >= 4 ? 'Symulacja: wszystkie zdarzenia już wystąpiły' : 'Symulacja: przyspiesz następne zdarzenie',
        act: () => {
          if (stage >= 4) return push('Wszystkie zdarzenia symulacji już wystąpiły. „Zmień tryb” → ten sam tryb uruchamia dzień od nowa.');
          forceNext.current = true;
          if (trial || dialog) push('Następne zdarzenie pojawi się po zamknięciu zmiany próbnej / okna.');
        },
      },
      { label: 'O prototypie', act: () => push('Prototyp komputerowy · System zarządzania lotniskiem · zespół: M. Dolny, B. Haltof, B. Laufer, J. Łodej') },
    ],
  };

  const onFlightClick = (f: Flight, e: React.MouseEvent) => {
    const r = winRef.current!.getBoundingClientRect();
    setPopover({ id: f.id, x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale });
  };

  const eff = trial ? diffEffects(trial.base, view) : null;
  const effBase = trial ? diffEffects(trial.base, trial.base) : null;

  return (
    <div className="desk-stage">
      <div
        ref={winRef}
        className={'win' + (trial ? ' trial' : '')}
        data-target="window"
        style={{ width: WIN_W, height: WIN_H, transform: `scale(${scale})` }}
        onMouseDown={() => menu && setMenu(null)}
      >
        {/* pasek tytułu */}
        <div className="titlebar">
          <span>
            {trial ? (
              <>
                Plan operacyjny — 16.11.2026 · <b>ZMIANA PRÓBNA (niewidoczna dla innych)</b>
              </>
            ) : (
              <>Plan operacyjny — wtorek 16.11.2026 · zmiana dzienna · dyspozytor: A. Nowak</>
            )}
          </span>
          <span style={{ flex: 1 }} />
          <button data-target="training-toggle" className={'trainbtn' + (training ? ' on' : '')} onClick={() => setTraining((v) => !v)} title="Tryb szkoleniowy: wskazówki następnego kroku, objaśnienia pojęć, automatyczne wyjaśnienia konfliktów">
            TRYB SZKOLENIOWY: {training ? 'WŁ.' : 'WYŁ.'}
          </button>
          <span className="winctl">— ▢ ✕</span>
        </div>
        {/* menu */}
        <div className="menubar">
          {Object.keys(menus).map((m) => (
            <div key={m} className={'menu' + (menu === m ? ' open' : '')} onMouseDown={(e) => e.stopPropagation()}>
              <button onClick={() => setMenu(menu === m ? null : m)} onMouseEnter={() => menu && setMenu(m)}>
                {m}
              </button>
              {menu === m && (
                <div className="menu-drop">
                  {menus[m].map((it, i) =>
                    it.sep ? (
                      <hr key={i} />
                    ) : (
                      <button
                        key={i}
                        onClick={() => {
                          setMenu(null);
                          it.act?.();
                        }}
                      >
                        <span className="chk">{it.check ? '✓' : ''}</span>
                        <span>{it.label}</span>
                        <span className="kbd">{it.key}</span>
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          ))}
          <span style={{ flex: 1 }} />
          <span className="menu-clock">🕘 {hm(clock)}</span>
        </div>

        {/* pasek narzędzi / pasek zmiany próbnej */}
        {!trial ? (
          <div className="toolbar" data-target="toolbar">
            <button className="btn" onClick={doUndo} disabled={!undo.length && !decisions.some((d) => d.status === 'published' && d.ops.length && !d.reverted)}>
              ↶ Cofnij <span className="kbd">Ctrl+Z</span>
            </button>
            <button className="btn" onClick={doRedo} disabled={!redo.length}>
              ↷ Ponów
            </button>
            <button className="btn" onClick={() => setDialog({ type: 'history' })}>
              Historia zmian <span className="kbd">Ctrl+H</span>
            </button>
            <span className="tsep" />
            <button className="btn" onClick={() => startTrial()}>
              Nowa zmiana próbna
            </button>
            <button className="btn" onClick={checkPlan}>
              Sprawdź plan <span className="kbd">F5</span>
            </button>
            <input ref={searchRef} className="search" placeholder="Szukaj lotu, stanowiska, bramki…  (Ctrl+F)" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button data-target="btn-publish" className="btn primary" disabled={!unpublished.length} onClick={() => setDialog({ type: 'publish' })}>
              Opublikuj zmiany ({unpublished.length})
            </button>
          </div>
        ) : null}

        <div data-target="alert-zone" className="alert-zone">
          {trial ? (
            <div className="alert trialbar">
              <span className="tag">ZMIANA PRÓBNA</span>
              <span className="alert-text">
                Zmiany widzisz tylko Ty. Pracownicy i pasażerowie ich nie dostaną, dopóki ich nie zatwierdzisz. Kliknij lub przeciągnij lot, aby go przenieść.
              </span>
              <button className="btn danger" onClick={discardTrial}>
                Odrzuć zmianę
              </button>
              <button data-target="btn-commit" className="btn primary" onClick={commitTrial}>
                Zatwierdź i opublikuj
              </button>
            </div>
          ) : banner ? (
            <div className="alert ok">
              <span className="tag ok">OPUBLIKOWANO</span>
              <span className="alert-text">{banner}</span>
              <button className="btn" onClick={() => setBanner(null)}>
                Zamknij
              </button>
            </div>
          ) : delayConflicts.length ? (
            <div className="alert warn">
              <span className="tag">OPÓŹNIENIE</span>
              <span className="alert-text">
                <b>
                  {delayed!.code} z {delayed!.route}u: +{delayed!.delay} min
                </b>{' '}
                (nowy przylot {hm(delayed!.start)}). Wpływa na {delayConflicts.length} kolejny przydział na stanowisku {delayed!.stand} (
                {delayConflicts.map((c) => fById(plan, c.flights.find((x) => x !== delayed!.id)!).code).join(', ')}) i bramkę {delayed!.gate}.
              </span>
              <button className="btn" onClick={() => flash(delayConflicts.flatMap((c) => c.flights))}>
                Pokaż dotknięte loty
              </button>
              <button data-target="btn-replan" className="btn primary" onClick={() => startTrial()}>
                Przeplanuj w zmianie próbnej
              </button>
            </div>
          ) : (
            <div className="alert calm">
              <span className="tag calm">SPOKOJNIE</span>
              <span className="alert-text">Brak nowych zdarzeń wymagających reakcji. {liveConflicts.length ? `W planie: ${liveConflicts.length} konflikt(y) — zobacz panel po prawej.` : 'Plan bez konfliktów ✓'}</span>
            </div>
          )}
        </div>

        <div className="cols">
          {/* lewa kolumna */}
          <div className="col-left">
            {trial ? (
              <>
                <h4>Wprowadzone zmiany ({trial.steps.length + (trial.base.some((f) => f.delay) ? 1 : 0)})</h4>
                {trial.base
                  .filter((f) => f.delay)
                  .map((f) => (
                    <div key={f.id} className="stepcard fixed">
                      <b>
                        1. {f.code}: przylot {hm(f.start)} (+{f.delay} min)
                      </b>
                      <small>źródło: komunikat przewoźnika · nie można usunąć</small>
                    </div>
                  ))}
                {trial.steps.map((s, i) => (
                  <div key={i} className="stepcard">
                    <b>
                      {i + 2}. {s.label}
                    </b>
                    <small>{s.sub}</small>
                    {i === trial.steps.length - 1 && (
                      <button data-target="step-remove" className="btn sm" onClick={doUndo}>
                        Usuń ten krok
                      </button>
                    )}
                  </div>
                ))}
                <p className="muted small">Kliknij lot na planie, aby przenieść go na inne stanowisko. Każdy krok trafia na tę listę i można go osobno usunąć (Ctrl+Z).</p>
                {training && (
                  <div className="wizard">
                    <div className="wizard-head" onClick={() => setTrialHelpOpen((v) => !v)}>
                      Kreator — krok po kroku {trialHelpOpen ? '▾' : '▸'}
                    </div>
                    {trialHelpOpen &&
                      (() => {
                        const baseIds = new Set(baseConflicts.map((c) => c.id));
                        const fresh = conflicts.filter((c) => !baseIds.has(c.id));
                        const s1 = true;
                        const s2 = trial.steps.length > 0;
                        const s3 = s2 && fresh.length === 0 && conflicts.length < baseConflicts.length;
                        const s4 = s3 && conflicts.length === 0;
                        const items = [
                          [s1, 'Znajdź lot w konflikcie (czerwony prostokąt).'],
                          [s2, 'Kliknij go i wybierz inne stanowisko.'],
                          [s3, 'Sprawdź „Skutki zmiany”: 0 nowych konfliktów.'],
                          [s4, 'Gdy konfliktów brak — „Zatwierdź i opublikuj”.'],
                        ] as const;
                        return (
                          <ol>
                            {items.map(([d, t], i) => (
                              <li key={i} className={d ? 'done' : ''}>
                                <span>{d ? '✓' : i + 1}</span>
                                {t}
                              </li>
                            ))}
                          </ol>
                        );
                      })()}
                  </div>
                )}
              </>
            ) : (
              <>
                <h4>
                  <Term k="przydzial" on={training}>
                    Loty bez przydziału
                  </Term>{' '}
                  ({view.filter((f) => !f.stand).length})
                </h4>
                <p className="muted small">Kliknij lub przeciągnij lot na oś czasu, aby przydzielić stanowisko.</p>
                {view
                  .filter((f) => !f.stand)
                  .map((f) => (
                    <div
                      key={f.id}
                      className="uacard"
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/flight', f.id)}
                      onClick={(e) => onFlightClick(f, e)}
                    >
                      <b>
                        {f.code} · {f.route} · {hm(f.end)}
                      </b>
                      <small>
                        {f.acShort} · kat. {f.cat} · {f.schengen ? 'Schengen' : 'non-Schengen'}
                      </small>
                    </div>
                  ))}
                <button className="collapser" onClick={() => setFiltersOpen((v) => !v)}>
                  {filtersOpen ? '▾' : '▸'} Filtry i legenda
                </button>
                {filtersOpen && (
                  <div className="filters">
                    <label>
                      <input type="checkbox" checked={filters.schengen} onChange={(e) => setFilters({ ...filters, schengen: e.target.checked })} /> Schengen
                    </label>
                    <label>
                      <input type="checkbox" checked={filters.non} onChange={(e) => setFilters({ ...filters, non: e.target.checked })} /> non-Schengen
                    </label>
                    <label>
                      <input type="checkbox" checked={filters.onlyConflicts} onChange={(e) => setFilters({ ...filters, onlyConflicts: e.target.checked })} /> tylko z konfliktami
                    </label>
                  </div>
                )}
                <div className="legend">
                  <span>
                    <i className="lg grey" /> przydział OK
                  </span>
                  <span>
                    <i className="lg red" /> konflikt
                  </span>
                  <span>
                    <i className="lg orange" /> opóźnienie / zmiana
                  </span>
                  <span>
                    <i className="lg blue" /> zaznaczony
                  </span>
                </div>
              </>
            )}
          </div>

          {/* środek */}
          <div className="col-mid">
            <div className="tabs">
              {trial ? (
                <>
                  {(['before', 'after', 'both'] as const).map((v) => (
                    <button key={v} className={'tab' + (trialView === v ? ' on' : '')} onClick={() => setTrialView(v)}>
                      {v === 'before' ? 'Przed' : v === 'after' ? 'Po zmianie' : 'Nałóż oba'}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <button className={'tab' + (tab === 'stand' ? ' on' : '')} onClick={() => setTab('stand')}>
                    Stanowiska postojowe
                  </button>
                  <button className={'tab' + (tab === 'gate' ? ' on' : '')} onClick={() => setTab('gate')}>
                    Bramki
                  </button>
                  <button className={'tab' + (tab === 'list' ? ' on' : '')} onClick={() => setTab('list')}>
                    Lista lotów
                  </button>
                </>
              )}
              <span style={{ flex: 1 }} />
              {!trial && training && <span className="muted small">Kliknij lot, aby go przenieść · najedź na pojęcie, aby zobaczyć objaśnienie</span>}
            </div>
            {!trial && tab === 'list' ? (
              <div className="flist">
                <table>
                  <thead>
                    <tr>
                      <th>Lot</th>
                      <th>Kierunek</th>
                      <th>Samolot</th>
                      <th>Stanowisko</th>
                      <th>Bramka</th>
                      <th>Na stanowisku</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {[...view]
                      .sort((a, b) => a.start - b.start)
                      .filter((f) => !search || (f.code + f.route).toLowerCase().includes(search.toLowerCase()))
                      .map((f) => {
                        const c = conflicts.filter((x) => x.flights.includes(f.id));
                        return (
                          <tr key={f.id} className={c.length ? 'bad' : f.delay ? 'warnrow' : ''}>
                            <td>
                              <b>{f.code}</b>
                            </td>
                            <td>{f.route}</td>
                            <td>
                              {f.acShort} (kat. {f.cat})
                            </td>
                            <td>{standName(f.stand)}</td>
                            <td>{f.gate ?? '—'}</td>
                            <td>
                              {hm(f.start)}–{hm(f.end)}
                            </td>
                            <td>{c.length ? `! ${c.length} konflikt` : f.delay ? `opóźniony +${f.delay}` : f.stand ? 'OK' : 'bez przydziału'}</td>
                            <td>
                              <button className="btn sm" onClick={(e) => onFlightClick(f, e)}>
                                Przenieś…
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Timeline
                plan={view}
                base={trial?.base}
                mode={trial ? trialView : 'live'}
                by={trial ? 'stand' : tab === 'gate' ? 'gate' : 'stand'}
                conflicts={conflicts}
                clock={clock}
                highlight={highlight}
                selected={popover?.id ?? null}
                search={search}
                dim={dimFn}
                training={training}
                onFlightClick={onFlightClick}
                onDropFlight={(id, st) => applyMove(id, st, 'przeciągnięte ręcznie')}
              />
            )}
          </div>

          {/* prawa kolumna */}
          <div className="col-right" data-target="panel-right">
            {trial && eff && effBase ? (
              <>
                <h4>Skutki zmiany</h4>
                <table className="eff">
                  <thead>
                    <tr>
                      <th />
                      <th>przed</th>
                      <th>po</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className={eff.conflicts < effBase.conflicts ? 'better' : eff.conflicts > effBase.conflicts ? 'worse' : ''}>
                      <td>
                        <Term k="konflikt" on={training}>
                          Konflikty
                        </Term>
                      </td>
                      <td>{effBase.conflicts}</td>
                      <td>{eff.conflicts}</td>
                    </tr>
                    <tr>
                      <td>Przesunięte loty</td>
                      <td>—</td>
                      <td>{eff.moved || '—'}</td>
                    </tr>
                    <tr>
                      <td>Zmienione bramki</td>
                      <td>—</td>
                      <td>{eff.gates || '—'}</td>
                    </tr>
                    <tr>
                      <td>Do powiadomienia</td>
                      <td>—</td>
                      <td>{eff.workers ? `${eff.workers} prac. · ~${eff.pax} pas.` : '—'}</td>
                    </tr>
                  </tbody>
                </table>
                {baseConflicts
                  .filter((c) => !conflicts.some((x) => x.id === c.id))
                  .map((c) => (
                    <div key={c.id} className="card good">
                      <b>✓ Rozwiązany: {c.title}</b>
                    </div>
                  ))}
                {conflicts.map((c) => {
                  const isNew = !baseConflicts.some((x) => x.id === c.id);
                  return (
                    <div key={c.id} className="card bad">
                      <b>
                        ! {isNew ? `Nowy konflikt o ${hm(c.at)}` : 'Nadal konflikt'}: {c.title}
                      </b>
                      <small>{c.short}</small>
                      <div className="row">
                        <button className="btn sm primary" onClick={() => openExplain(c.id)}>
                          Wyjaśnij
                        </button>
                        <button className="btn sm" onClick={() => flash(c.flights)}>
                          Pokaż
                        </button>
                      </div>
                    </div>
                  );
                })}
                <p className="muted small">
                  Po zatwierdzeniu powiadomienie trafi do {eff.workers || 0} pracowników (każdy musi potwierdzić){eff.pax ? ` oraz do ~${eff.pax} pasażerów śledzących zmienione loty` : ''}.
                </p>
              </>
            ) : (
              <>
                <h4>
                  <Term k="konflikt" on={training}>
                    Konflikty
                  </Term>{' '}
                  ({liveConflicts.length})
                </h4>
                {liveConflicts.length === 0 && <div className="card good">✓ Brak konfliktów w planie</div>}
                {liveConflicts.map((c) => (
                  <div key={c.id} className="card bad" data-target={`card-${c.id}`}>
                    <b>! {c.title}</b>
                    <small>{c.short}</small>
                    <div className="row">
                      <button data-target={`explain-${c.id}`} className="btn sm primary" onClick={() => openExplain(c.id)}>
                        Wyjaśnij
                      </button>
                      <button className="btn sm" onClick={() => flash(c.flights)}>
                        Pokaż na planie
                      </button>
                    </div>
                  </div>
                ))}
                <h4>
                  <Term k="potwierdzenie" on={training}>
                    Potwierdzenia pracowników
                  </Term>
                </h4>
                {acks.map((g) => {
                  const ok = g.workers.filter((w) => w.ok).length;
                  const all = ok === g.workers.length;
                  const missing = g.workers.filter((w) => !w.ok);
                  return (
                    <div key={g.id} className={'card ' + (all ? (clock - g.sentAt < 30 && g.id > 2 ? 'good' : '') : 'pending')}>
                      <b>
                        {all ? '✓ ' : ''}
                        {g.title} · {ok}/{g.workers.length} potw.
                      </b>
                      {all ? (
                        <small>Wszyscy potwierdzili ✓</small>
                      ) : (
                        <>
                          <small>
                            Wysłano {hm(g.sentAt)} · czekam na: {missing.map((w) => `${w.role} — ${w.name}`).join(', ')}
                          </small>
                          {missing.every((w) => w.name === g.stubborn) && (
                            <div className="row">
                              <button
                                data-target={`ack-remind-${g.id}`}
                                className="btn sm"
                                onClick={() => {
                                  setAcks((a) => a.map((x) => (x.id === g.id ? { ...x, reminded: clock } : x)));
                                  push(`Przypomnienie wysłane ${hm(clock)} (wibracja) do: ${missing.map((w) => w.name).join(', ')}`, 'ok');
                                }}
                              >
                                Przypomnij
                              </button>
                              <button data-target={`ack-call-${g.id}`} className="btn sm" onClick={() => setDialog({ type: 'call', ack: g.id, worker: missing[0].name })}>
                                📞 Zadzwoń
                              </button>
                            </div>
                          )}
                          {g.reminded && <small className="okline">✓ Przypomnienie wysłane {hm(g.reminded)} (wibracja)</small>}
                        </>
                      )}
                    </div>
                  );
                })}
                <h4>Zgłoszenia od pracowników ({reports.filter((r) => !r.closed).length})</h4>
                {reports.filter((r) => !r.closed).length === 0 && <p className="muted small">Brak nowych zgłoszeń.</p>}
                {reports
                  .filter((r) => !r.closed)
                  .map((r) => (
                    <div key={r.id} className={'card' + (r.reply ? '' : r.id > 1 ? ' pending' : '')} data-target={`report-${r.id}`}>
                      <b>
                        {r.title} · {hm(r.time)}
                      </b>
                      <small>
                        Zgłasza: {r.who} · {r.category}
                      </small>
                      {r.reply && <small className="okline">✓ Odpowiedź wysłana: „{r.reply}”</small>}
                      <div className="row">
                        <button data-target={`report-open-${r.id}`} className="btn sm primary" onClick={() => setDialog({ type: 'report', id: r.id })}>
                          Otwórz
                        </button>
                        <button className="btn sm" onClick={() => setReports((x) => x.map((y) => (y.id === r.id ? { ...y, closed: true } : y)))}>
                          Oznacz jako załatwione
                        </button>
                      </div>
                    </div>
                  ))}
              </>
            )}
          </div>
        </div>

        {/* pasek stanu */}
        <div className="statusbar">
          {status ? (
            <>
              <span>{status.text}</span>
              {status.undoable === 'undo' && (
                <button className="linkbtn" onClick={doUndo}>
                  [Cofnij]
                </button>
              )}
              {status.undoable === 'redo' && (
                <button className="linkbtn" onClick={doRedo}>
                  [Ponów]
                </button>
              )}
            </>
          ) : (
            <span>Brak decyzji w tej sesji</span>
          )}
          <span>·</span>
          <span className={unpublished.length ? 'warntext' : ''}>{unpublished.length} zmian(y) nieopublikowanych</span>
          <span>·</span>
          <span>połączenie OK</span>
          <span style={{ flex: 1 }} />
          {trial && <span className="warntext">TRYB PRÓBNY — plan obowiązujący bez zmian</span>}
        </div>

        {/* dymek: przeniesienie lotu */}
        {popover &&
          (() => {
            const f = fById(view, popover.id);
            const fc = conflicts.filter((c) => c.flights.includes(f.id));
            const left = Math.min(popover.x + 8, WIN_W - 330);
            const top = Math.min(popover.y + 8, WIN_H - 470);
            return (
              <>
                <div className="pop-back" onMouseDown={() => setPopover(null)} />
                <div className="popover" style={{ left, top }}>
                  <div className="pop-title">
                    {f.stand ? 'Przenieś' : 'Przydziel'} {f.code} ({hm(f.start)}–{hm(f.end)}, {f.acShort} kat. {f.cat}) na stanowisko:
                  </div>
                  {STANDS.filter((s) => s.id !== f.stand).map((s) => {
                    const e = evalMove(view, f.id, s.id);
                    const ok = e.newConflicts.length === 0;
                    return (
                      <button key={s.id} className={'pop-opt' + (ok ? '' : ' bad')} onClick={() => applyMove(f.id, s.id)}>
                        <b>
                          {s.label} ({s.cat})
                        </b>
                        <span className={ok ? 'tg ok' : 'tg bad'}>{ok ? '✓ bez konfliktów' : '! konflikt'}</span>
                        {e.gateFrom !== null && e.gateFrom !== e.gateTo && <span className="tg chg">bramka {e.gateFrom}→{e.gateTo}</span>}
                      </button>
                    );
                  })}
                  {fc.length > 0 && (
                    <button className="btn sm" style={{ marginTop: 6 }} onClick={() => (setPopover(null), openExplain(fc[0].id))}>
                      Wyjaśnij konflikt tego lotu
                    </button>
                  )}
                  {!trial && f.stand && (
                    <p className="muted small" style={{ margin: '6px 0 0' }}>
                      Zmiana trafi do planu jako nieopublikowana.{' '}
                      <button className="linkbtn" onClick={() => startTrial()}>
                        Wolisz najpierw sprawdzić skutki? Zmiana próbna →
                      </button>
                    </p>
                  )}
                  <button className="btn sm ghostbtn" onClick={() => setPopover(null)}>
                    Anuluj
                  </button>
                </div>
              </>
            );
          })()}

        {/* okna dialogowe */}
        {dialog?.type === 'conflict' && (
          <ConflictDialog
            plan={view}
            conflicts={conflicts}
            ids={dialog.ids}
            idx={dialog.idx}
            trial={!!trial}
            autoExplain={autoExplain}
            setAutoExplain={setAutoExplain}
            onIdx={(i) => setDialog({ ...dialog, idx: i })}
            onSeen={(id) => setExplained((s) => new Set(s).add(id))}
            onClose={() => setDialog(null)}
            onShow={(ids) => {
              setDialog(null);
              flash(ids);
            }}
            onApply={(id, st) => {
              setDialog(null);
              applyMove(id, st, 'rozwiązanie z okna wyjaśnienia');
              if (!trial) push('Zastosowano rozwiązanie. Zmiana nie jest jeszcze opublikowana — Ctrl+Z cofa decyzję.', 'ok');
            }}
            onTrial={(id, st) => startTrial({ id, stand: st })}
            onHelp={() => setDialog({ type: 'glossary' })}
          />
        )}
        {dialog?.type === 'history' && (
          <HistoryDialog
            decisions={decisions}
            plan={plan}
            sel={dialog.sel}
            onClose={() => setDialog(null)}
            onRevert={revertDecision}
            onNotAvailable={(t) => push(t, 'warn')}
          />
        )}
        {dialog?.type === 'call' && (
          <CallDialog
            worker={acks.find((a) => a.id === dialog.ack)!.workers.find((w) => w.name === dialog.worker)!}
            onEnd={(talked) => {
              if (talked) {
                setAcks((a) =>
                  a.map((g) => (g.id === dialog.ack ? { ...g, workers: g.workers.map((w) => (w.name === dialog.worker ? { ...w, ok: true, at: clock, how: 'telefonicznie' } : w)) } : g)),
                );
                push(`${dialog.worker} potwierdził zmianę telefonicznie (${hm(clock)}).`, 'ok');
              }
              setDialog(null);
            }}
          />
        )}
        {dialog?.type === 'glossary' && <GlossaryDialog onClose={() => setDialog(null)} />}
        {dialog?.type === 'publish' && (
          <PublishDialog
            from={published}
            to={plan}
            onClose={() => setDialog(null)}
            onPublish={() => {
              setDialog(null);
              publish(published, plan);
            }}
          />
        )}
        {dialog?.type === 'report' && (
          <ReportDialog
            report={reports.find((r) => r.id === dialog.id)!}
            onClose={() => setDialog(null)}
            onHistory={(sel) => setDialog({ type: 'history', sel })}
            onReply={(txt) => {
              setReports((x) => x.map((y) => (y.id === dialog.id ? { ...y, reply: txt } : y)));
              setDialog(null);
              push('Odpowiedź wysłana do zgłaszającego.', 'ok');
            }}
          />
        )}

        {hint && <HintBubble container={winRef} scale={scale} target={hint.target} title={hint.title} text={hint.text} onDismiss={() => setDismissed((s) => new Set(s).add(hint.key))} />}
        {tour !== null && (
          <Tour
            container={winRef}
            scale={scale}
            step={tour}
            onStep={setTour}
            onClose={() => {
              setTour(null);
              onTourSeen();
            }}
          />
        )}
        <Toasts toasts={toasts} />
      </div>
    </div>
  );
}
