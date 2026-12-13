// Model danych planu dnia i wykrywanie konfliktów.
// Dane są symulowane (zgodnie z założeniami projektu) — nie ma prawdziwego backendu.

export type Cat = 'C' | 'D' | 'E';

export interface Stand {
  id: string;
  label: string; // np. "St. 12"
  cat: Cat;
  gates: number[]; // bramki obsługiwane z tego stanowiska (pierwsza = domyślna)
  disabledFrom?: number; // stanowisko wyłączone od tej minuty
  disabledReason?: string;
}

export interface Worker {
  name: string;
  role: string;
}

export interface Flight {
  id: string;
  code: string; // np. "LO 3923"
  route: string; // np. "Frankfurt"
  ac: string; // typ samolotu
  acShort: string;
  cat: Cat;
  span: number; // rozpiętość skrzydeł w m
  stand: string | null;
  start: number; // minuty od północy (zajęcie stanowiska)
  end: number;
  gate: number | null;
  schengen: boolean;
  pax: number;
  workers: Worker[];
  delay?: number; // opóźnienie w minutach
  origStart?: number;
  origEnd?: number;
  prevAc?: string; // poprzedni typ samolotu (po podmianie)
}

export type Plan = Flight[];

export const MIN_TURN = 25; // minimalny czas między lotami na jednym stanowisku
export const DAY_START = 6 * 60;
export const DAY_END = 14 * 60;

export const CAT_SPAN: Record<Cat, number> = { C: 36, D: 52, E: 65 };
const CAT_ORDER: Record<Cat, number> = { C: 0, D: 1, E: 2 };

export const STANDS: Stand[] = [
  { id: '1', label: 'St. 1', cat: 'C', gates: [1, 2] },
  { id: '2', label: 'St. 2', cat: 'C', gates: [1, 2] },
  { id: '3', label: 'St. 3', cat: 'E', gates: [2, 3] },
  { id: '4', label: 'St. 4', cat: 'C', gates: [3, 4], disabledFrom: 9 * 60 + 40, disabledReason: 'awaria zasilacza GPU' },
  { id: '7', label: 'St. 7', cat: 'D', gates: [6, 5] },
  { id: '12', label: 'St. 12', cat: 'C', gates: [5, 6] },
  { id: '14', label: 'St. 14', cat: 'C', gates: [6, 7] },
  { id: '15', label: 'St. 15', cat: 'C', gates: [7, 8] },
  { id: '16', label: 'St. 16', cat: 'D', gates: [8, 9] },
];

export const GATES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const standById = (id: string | null) => STANDS.find((s) => s.id === id);
export const standName = (id: string | null) => {
  const s = standById(id);
  return s ? `${s.label} (${s.cat})` : '—';
};

export const hm = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = Math.round(m % 60);
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const W = (name: string, role: string): Worker => ({ name, role });

const crew3921: Worker[] = [
  W('K. Nowicka', 'obsługa bramki'),
  W('J. Kowalski', 'obsługa bramki 5'),
  W('P. Zając', 'handling'),
  W('M. Wiśniewski', 'obsługa płyty'),
];
const crew3923: Worker[] = [
  W('M. Wiśniewski', 'obsługa płyty'),
  W('K. Nowicka', 'obsługa bramki'),
  W('J. Kowalski', 'obsługa bramki 5'),
  W('P. Zając', 'handling'),
  W('A. Lis', 'sprzątanie'),
];
const crew = (n: number, base: string): Worker[] =>
  [W('T. Mazur', 'obsługa płyty'), W('E. Wójcik', 'obsługa bramki'), W('R. Kaczmarek', 'handling'), W('O. Piątek', 'sprzątanie')]
    .slice(0, n)
    .map((w) => ({ ...w, role: w.role + (base ? '' : '') }));

const F = (f: Partial<Flight> & Pick<Flight, 'id' | 'code' | 'route' | 'ac' | 'acShort' | 'cat' | 'span' | 'stand' | 'start' | 'end' | 'gate'>): Flight => ({
  schengen: true,
  pax: 150,
  workers: crew(3, f.code),
  ...f,
});

const t = (h: number, m: number) => h * 60 + m;

/** Plan dnia: wtorek 16.11.2026, stan po zgłoszeniu opóźnienia LO 3921 i podmianie samolotu PS 0841. */
export function basePlan(): Plan {
  return [
    F({ id: 'LH1366', code: 'LH 1366', route: 'Monachium', ac: 'Airbus A320', acShort: 'A320', cat: 'C', span: 35.8, stand: '1', start: t(6, 15), end: t(7, 20), gate: 1 }),
    F({ id: 'LO281', code: 'LO 281', route: 'Warszawa', ac: 'Embraer 195', acShort: 'E195', cat: 'C', span: 28.7, stand: '1', start: t(9, 0), end: t(10, 15), gate: 2, pax: 112 }),
    F({ id: 'W61101', code: 'W6 1101', route: 'Londyn Luton', ac: 'Airbus A321', acShort: 'A321', cat: 'C', span: 35.8, stand: '2', start: t(7, 0), end: t(8, 30), gate: 2, schengen: false }),
    F({ id: 'KL1995', code: 'KL 1995', route: 'Amsterdam', ac: 'Boeing 737-800', acShort: 'B738', cat: 'C', span: 35.8, stand: '2', start: t(10, 45), end: t(11, 45), gate: 2 }),
    F({ id: 'LO3', code: 'LO 3 · B788', route: 'Chicago', ac: 'Boeing 787-8', acShort: 'B788', cat: 'E', span: 60.1, stand: '3', start: t(8, 0), end: t(9, 45), gate: 3, schengen: false, pax: 240 }),
    F({ id: 'SK1757', code: 'SK 1757', route: 'Kopenhaga', ac: 'Airbus A320neo', acShort: 'A20N', cat: 'C', span: 35.8, stand: '4', start: t(6, 30), end: t(9, 0), gate: 4 }),
    F({ id: 'FR1902', code: 'FR 1902', route: 'Bergamo', ac: 'Boeing 737-800', acShort: 'B738', cat: 'C', span: 35.8, stand: '7', start: t(10, 25), end: t(11, 30), gate: 6, pax: 186 }),
    F({
      id: 'LO3921', code: 'LO 3921', route: 'Frankfurt', ac: 'Embraer 195', acShort: 'E195', cat: 'C', span: 28.7, stand: '12',
      start: t(9, 50), end: t(10, 40), gate: 5, pax: 112, workers: crew3921, delay: 40, origStart: t(9, 10), origEnd: t(10, 0),
    }),
    F({ id: 'LO3923', code: 'LO 3923', route: 'Monachium', ac: 'Airbus A320', acShort: 'A320', cat: 'C', span: 35.8, stand: '12', start: t(10, 30), end: t(11, 36), gate: 5, pax: 170, workers: crew3923 }),
    F({ id: 'OS622', code: 'OS 622', route: 'Wiedeń', ac: 'Embraer 195', acShort: 'E195', cat: 'C', span: 28.7, stand: '12', start: t(12, 10), end: t(12, 50), gate: 6, pax: 104 }),
    F({
      id: 'PS0841', code: 'PS 0841', route: 'Kopenhaga', ac: 'Boeing 767-300', acShort: 'B767', cat: 'D', span: 47.6, stand: '14', start: t(8, 55), end: t(9, 55), gate: 6, pax: 210,
      prevAc: 'Boeing 737-800', workers: crew(3, 'PS'),
    }),
    F({ id: 'LX1347', code: 'LX 1347', route: 'Zurych', ac: 'Airbus A220-300', acShort: 'BCS3', cat: 'C', span: 35.1, stand: '15', start: t(7, 30), end: t(8, 45), gate: 7, schengen: true }),
    F({ id: 'LX1349', code: 'LX 1349', route: 'Zurych', ac: 'Airbus A220-300', acShort: 'BCS3', cat: 'C', span: 35.1, stand: '15', start: t(11, 55), end: t(12, 40), gate: 8 }),
    F({ id: 'AY1144', code: 'AY 1144', route: 'Helsinki', ac: 'Airbus A321', acShort: 'A321', cat: 'C', span: 35.8, stand: '16', start: t(12, 10), end: t(13, 40), gate: 9 }),
    // loty bez przydziału
    F({ id: 'W61234', code: 'W6 1234', route: 'Budapeszt', ac: 'Airbus A320', acShort: 'A320', cat: 'C', span: 35.8, stand: null, start: t(10, 5), end: t(11, 5), gate: null }),
    F({ id: 'EK180', code: 'EK 180', route: 'Dubaj', ac: 'Boeing 777-300ER', acShort: 'B777', cat: 'E', span: 64.8, stand: null, start: t(11, 10), end: t(12, 40), gate: null, schengen: false, pax: 350 }),
    F({ id: 'FR2710', code: 'FR 2710', route: 'Dublin', ac: 'Boeing 737-800', acShort: 'B738', cat: 'C', span: 35.8, stand: null, start: t(12, 20), end: t(13, 15), gate: null, schengen: false, pax: 189 }),
  ];
}

// ---------------- Konflikty ----------------

export type ConflictKind = 'gap' | 'cat' | 'off';

export interface Conflict {
  id: string;
  kind: ConflictKind;
  stand: string;
  flights: string[]; // [pierwszy, drugi] lub [lot]
  movable: string; // lot, który najrozsądniej przenieść
  at: number; // minuta, w której występuje konflikt
  title: string; // krótki tytuł do karty
  short: string; // opis pod tytułem
  what: string; // „Co się stało”
  why: string; // „Dlaczego to jest konflikt?”
}

const fById = (plan: Plan, id: string) => plan.find((f) => f.id === id)!;

export function findConflicts(plan: Plan): Conflict[] {
  const out: Conflict[] = [];
  for (const s of STANDS) {
    const fl = plan.filter((f) => f.stand === s.id).sort((a, b) => a.start - b.start);
    for (const f of fl) {
      if (CAT_ORDER[f.cat] > CAT_ORDER[s.cat]) {
        out.push({
          id: `cat:${f.id}:${s.id}`,
          kind: 'cat',
          stand: s.id,
          flights: [f.id],
          movable: f.id,
          at: f.start,
          title: `${s.label.replace('St.', 'St.')}: ${f.acShort} na stanowisku kat. ${s.cat}`,
          short: f.prevAc ? `Zmiana typu samolotu ${f.code} (${f.acShort}, kat. ${f.cat}).` : `${f.code} wymaga stanowiska kat. ${f.cat}.`,
          what: f.prevAc
            ? `Przewoźnik podstawił inny samolot dla lotu ${f.code} (${hm(f.start)}): ${f.ac} zamiast ${f.prevAc}. Lot jest nadal przydzielony do stanowiska ${s.id}.`
            : `Lot ${f.code} (${f.ac}) został przydzielony do stanowiska ${s.id}.`,
          why: `Stanowisko ${s.id} obsługuje samoloty co najwyżej kategorii ${s.cat} (rozpiętość skrzydeł do ${CAT_SPAN[s.cat]} m). ${f.ac} ma rozpiętość ${String(f.span).replace('.', ',')} m, czyli kategorię ${f.cat}. Samolot nie zmieści się bezpiecznie na tym stanowisku.`,
        });
      }
      if (s.disabledFrom !== undefined && f.end > s.disabledFrom) {
        out.push({
          id: `off:${f.id}:${s.id}`,
          kind: 'off',
          stand: s.id,
          flights: [f.id],
          movable: f.id,
          at: Math.max(f.start, s.disabledFrom),
          title: `${s.label}: stanowisko wyłączone`,
          short: `${f.code} przydzielony do wyłączonego stanowiska.`,
          what: `Lot ${f.code} jest przydzielony do stanowiska ${s.id}, które od ${hm(s.disabledFrom)} jest wyłączone.`,
          why: `Stanowisko ${s.id} jest wyłączone z użytku (${s.disabledReason}). Nie można na nim obsłużyć samolotu, dopóki ktoś go z powrotem nie włączy.`,
        });
      }
    }
    for (let i = 0; i + 1 < fl.length; i++) {
      const a = fl[i];
      const b = fl[i + 1];
      const gap = b.start - a.end;
      if (gap < MIN_TURN) {
        const why = a.delay
          ? `Między dwoma samolotami na jednym stanowisku musi być co najmniej ${MIN_TURN} min (odholowanie, sprzątanie płyty, podstawienie sprzętu). ${a.code} (+${a.delay} min) zajmuje stanowisko do ${hm(a.end)}, a ${b.code} przyjeżdża o ${hm(b.start)}. Przerwa: ${gap} min.`
          : `Między dwoma samolotami na jednym stanowisku musi być co najmniej ${MIN_TURN} min (odholowanie, sprzątanie płyty, podstawienie sprzętu). ${a.code} kończy się o ${hm(a.end)}, a ${b.code} zaczyna o ${hm(b.start)}. Przerwa: ${gap} min.`;
        out.push({
          id: `gap:${a.id}:${b.id}`,
          kind: 'gap',
          stand: s.id,
          flights: [a.id, b.id],
          movable: b.id,
          at: b.start,
          title: gap < 0 ? `${s.label}: ${a.code} nachodzi na ${b.code}` : `${s.label}: za krótka przerwa ${a.code} / ${b.code}`,
          short: a.delay
            ? `Opóźnienie skróciło przerwę między lotami do ${gap} min (min. ${MIN_TURN} min).`
            : `Przerwa między lotami ${gap} min (min. ${MIN_TURN} min).`,
          what: a.delay
            ? `Lot ${a.code} z ${a.route === 'Frankfurt' ? 'Frankfurtu' : a.route} jest opóźniony o ${a.delay} min. Samolot zajmie stanowisko ${s.id} dłużej, niż planowano, a kolejny lot (${b.code}) ma przydzielone to samo stanowisko.`
            : `Na stanowisku ${s.id} lot ${b.code} zaczyna się zbyt krótko po locie ${a.code}.`,
          why,
        });
      }
    }
  }
  return out.sort((x, y) => x.at - y.at);
}

export const flightConflicts = (cs: Conflict[], id: string) => cs.filter((c) => c.flights.includes(id));

// ---------------- Przenoszenie i ocena skutków ----------------

export function gateFor(f: Flight, standId: string): number {
  const s = standById(standId)!;
  if (f.gate !== null && s.gates.includes(f.gate)) return f.gate;
  return s.gates[0];
}

export function moveFlight(plan: Plan, id: string, standId: string): Plan {
  return plan.map((f) => (f.id === id ? { ...f, stand: standId, gate: gateFor(f, standId) } : f));
}

export function setGate(plan: Plan, id: string, gate: number): Plan {
  return plan.map((f) => (f.id === id ? { ...f, gate } : f));
}

export interface MoveEval {
  stand: string;
  newConflicts: Conflict[];
  resolved: Conflict[];
  gateFrom: number | null;
  gateTo: number;
  freeFrom: number;
  freeTo: number;
  workers: number;
  pax: number;
}

export function evalMove(plan: Plan, id: string, standId: string): MoveEval {
  const f = fById(plan, id);
  const before = findConflicts(plan);
  const after = findConflicts(moveFlight(plan, id, standId));
  const ids0 = new Set(before.map((c) => c.id));
  const ids1 = new Set(after.map((c) => c.id));
  const others = plan.filter((x) => x.stand === standId && x.id !== id);
  const prev = others.filter((x) => x.end <= f.start + 1).sort((a, b) => b.end - a.end)[0];
  const next = others.filter((x) => x.start >= f.start).sort((a, b) => a.start - b.start)[0];
  const gateTo = gateFor(f, standId);
  return {
    stand: standId,
    newConflicts: after.filter((c) => !ids0.has(c.id)),
    resolved: before.filter((c) => !ids1.has(c.id)),
    gateFrom: f.gate,
    gateTo,
    freeFrom: prev ? prev.end : DAY_START,
    freeTo: next ? next.start : DAY_END,
    workers: f.workers.length,
    pax: f.gate !== gateTo ? f.pax : 0,
  };
}

export function describeEval(e: MoveEval): string {
  const parts: string[] = [];
  parts.push(`Wolne ${hm(e.freeFrom)}–${hm(e.freeTo)}`);
  if (e.gateFrom !== null && e.gateFrom !== e.gateTo) {
    parts.push(`wymaga zmiany bramki ${e.gateFrom} → ${e.gateTo}`);
    parts.push(`trzeba powiadomić ${e.workers} prac. i ~${e.pax} pasażerów`);
  } else {
    parts.push('bramka bez zmian');
  }
  if (e.newConflicts.length === 0) parts.push('nie powoduje nowych konfliktów');
  else parts.push(`powoduje nowy konflikt (${e.newConflicts.map((c) => `${hm(c.at)}, ${standById(c.stand)?.label}`).join('; ')})`);
  return parts.join(' · ');
}

/** Najlepsze propozycje rozwiązania konfliktu: 0 nowych konfliktów, potem najmniej powiadomień. */
export function solutions(plan: Plan, c: Conflict, n = 3): MoveEval[] {
  const f = fById(plan, c.movable);
  const evals = STANDS.filter((s) => s.id !== f.stand)
    .map((s) => evalMove(plan, f.id, s.id))
    .filter((e) => e.resolved.some((r) => r.id === c.id));
  evals.sort(
    (a, b) =>
      a.newConflicts.length - b.newConflicts.length ||
      Number(a.gateFrom !== a.gateTo) - Number(b.gateFrom !== b.gateTo) ||
      Number(a.stand) - Number(b.stand),
  );
  return evals.slice(0, n);
}

export interface Effects {
  conflicts: number;
  moved: number;
  gates: number;
  workers: number;
  pax: number;
}

export function diffEffects(base: Plan, plan: Plan): Effects {
  let moved = 0;
  let gates = 0;
  const people = new Set<string>();
  let pax = 0;
  for (const f of plan) {
    const b = fById(base, f.id);
    if (b.stand !== f.stand) moved++;
    if (b.gate !== f.gate) {
      gates++;
      pax += f.pax;
    }
    if (b.stand !== f.stand || b.gate !== f.gate) f.workers.forEach((w) => people.add(w.name));
  }
  return { conflicts: findConflicts(plan).length, moved, gates, workers: people.size, pax };
}

export function changedFlights(base: Plan, plan: Plan): Flight[] {
  return plan.filter((f) => {
    const b = fById(base, f.id);
    return b.stand !== f.stand || b.gate !== f.gate;
  });
}

export function describeChange(base: Plan, plan: Plan): string {
  return changedFlights(base, plan)
    .map((f) => {
      const b = fById(base, f.id);
      const p: string[] = [];
      if (b.stand !== f.stand) p.push(b.stand ? `stanowisko ${b.stand} → ${f.stand}` : `przydzielono stanowisko ${f.stand}`);
      if (b.gate !== f.gate) p.push(b.gate ? `bramka ${b.gate} → ${f.gate}` : `bramka ${f.gate}`);
      return `${f.code}: ${p.join(', ')}`;
    })
    .join('; ');
}

export { fById };
