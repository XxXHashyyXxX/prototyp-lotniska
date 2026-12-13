import React from 'react';
import { Conflict, DAY_END, DAY_START, Flight, GATES, Plan, STANDS, fById, hm } from './model';
import { Term } from '../ui';

export const LABEL_W = 78;
export const PLOT_W = 792;
const PPM = PLOT_W / (DAY_END - DAY_START);
const x = (m: number) => (m - DAY_START) * PPM;
const ROW_H = 44;

export type TimelineMode = 'live' | 'before' | 'after' | 'both';

interface Props {
  plan: Plan;
  base?: Plan; // plan przed zmianą próbną (do „duchów”)
  mode: TimelineMode;
  by: 'stand' | 'gate';
  conflicts: Conflict[];
  clock: number;
  highlight: Set<string>;
  selected: string | null;
  search: string;
  dim: (f: Flight) => boolean;
  training: boolean;
  onFlightClick: (f: Flight, e: React.MouseEvent) => void;
  onDropFlight: (flightId: string, standId: string) => void;
}

export default function Timeline(p: Props) {
  const rows = p.by === 'stand' ? STANDS.map((s) => ({ key: s.id, label: s.label, cat: s.cat, stand: s })) : GATES.map((g) => ({ key: String(g), label: `Bramka ${g}`, cat: '' as const, stand: undefined }));
  const conflicted = new Set(p.conflicts.flatMap((c) => c.flights));
  const hours: number[] = [];
  for (let h = DAY_START; h <= DAY_END - 60; h += 60) hours.push(h);

  const rowOf = (f: Flight) => (p.by === 'stand' ? f.stand : f.gate === null ? null : String(f.gate));
  const changed = (f: Flight) => {
    if (!p.base) return false;
    const b = fById(p.base, f.id);
    return b.stand !== f.stand || b.gate !== f.gate;
  };

  return (
    <div className="tl" data-target="plan">
      <div className="tl-head">
        <div style={{ width: LABEL_W }} />
        <div className="tl-hours" style={{ width: PLOT_W }}>
          {hours.map((h) => (
            <span key={h} style={{ left: x(h) + 6 }}>
              {hm(h)}
            </span>
          ))}
        </div>
      </div>
      <div className="tl-body">
        {rows.map((r) => {
          const ghosts: Flight[] = [];
          if (p.base && (p.mode === 'after' || p.mode === 'both')) {
            for (const f of p.base) if (rowOf(f) === r.key && changed(p.plan.find((q) => q.id === f.id)!)) ghosts.push(f);
          }
          const shown = (p.mode === 'before' && p.base ? p.base : p.plan).filter((f) => rowOf(f) === r.key);
          const st = r.stand;
          return (
            <div
              key={r.key}
              className="tl-row"
              style={{ height: ROW_H }}
              onDragOver={(e) => p.by === 'stand' && e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData('text/flight');
                if (id && p.by === 'stand') p.onDropFlight(id, r.key);
              }}
            >
              <div className="tl-label" style={{ width: LABEL_W }}>
                {p.by === 'stand' ? (
                  <Term k="kategoria" on={p.training}>
                    {r.label} <b className="cat">{st?.cat}</b>
                  </Term>
                ) : (
                  r.label
                )}
              </div>
              <div className="tl-plot" style={{ width: PLOT_W }}>
                {hours.map((h) => (
                  <i key={h} className="tl-grid" style={{ left: x(h) }} />
                ))}
                {st?.disabledFrom !== undefined && (
                  <div className="tl-off" style={{ left: x(st.disabledFrom), width: PLOT_W - x(st.disabledFrom) }} title={`Stanowisko wyłączone od ${hm(st.disabledFrom)}: ${st.disabledReason}`}>
                    <span>wyłączone od {hm(st.disabledFrom)} · {st.disabledReason}</span>
                  </div>
                )}
                {p.by === 'stand' &&
                  p.mode !== 'before' &&
                  shown
                    .filter((f) => f.origStart !== undefined)
                    .map((f) => (
                      <div key={f.id + '-orig'} className="blk ghost" style={{ left: x(f.origStart!), width: x(f.start) - x(f.origStart!) }}>
                        <span>plan</span>
                      </div>
                    ))}
                {ghosts.map((f) => (
                  <div key={f.id + '-ghost'} className="blk ghost" style={{ left: x(f.start), width: x(f.end) - x(f.start) }}>
                    <span>{f.code} (było)</span>
                  </div>
                ))}
                {shown.map((f) => {
                  const isC = conflicted.has(f.id) && p.mode !== 'before' && !(f.delay && p.by === 'stand');
                  const isNew = p.mode !== 'before' && changed(f);
                  const hit = p.search.trim().length > 1 && (f.code + ' ' + f.route).toLowerCase().includes(p.search.trim().toLowerCase());
                  const cls = [
                    'blk',
                    f.delay && p.by === 'stand' ? 'delayed' : '',
                    isC ? 'conflict' : '',
                    isNew ? 'trialnew' : '',
                    p.selected === f.id || hit ? 'selected' : '',
                    p.highlight.has(f.id) ? 'pulse' : '',
                    p.dim(f) ? 'dim' : '',
                  ].join(' ');
                  const label = `${isC ? '! ' : ''}${f.code}${f.delay && p.by === 'stand' ? ` +${f.delay}'` : ''}${isNew && p.mode !== 'live' ? ' → tu' : ''}`;
                  return (
                    <div
                      key={f.id}
                      data-target={`flight-${f.id}`}
                      className={cls}
                      style={{ left: x(f.start), width: Math.max(28, x(f.end) - x(f.start)) }}
                      draggable={p.by === 'stand' && p.mode !== 'before'}
                      onDragStart={(e) => e.dataTransfer.setData('text/flight', f.id)}
                      onClick={(e) => p.mode !== 'before' && p.onFlightClick(f, e)}
                      title={`${f.code} · ${f.route} · ${f.ac} (kat. ${f.cat}) · ${hm(f.start)}–${hm(f.end)} · bramka ${f.gate ?? '—'}`}
                    >
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="tl-now" style={{ left: LABEL_W + x(p.clock) }}>
          <span>teraz {hm(p.clock)}</span>
        </div>
      </div>
    </div>
  );
}
