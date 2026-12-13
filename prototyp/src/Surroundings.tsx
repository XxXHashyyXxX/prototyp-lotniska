import React, { useEffect, useRef } from 'react';
import { hm } from './dispatcher/model';

// Panel „Wokół Ciebie”: symuluje to, co dzieje się w otoczeniu użytkownika telefonu
// (czego urządzenie nie wie samo z siebie) — np. awaria czytnika, utrata zasięgu.

export interface EnvItem {
  time: number;
  text: string;
}

export default function Surroundings({ role, items, canForce, onForce }: { role: string; items: EnvItem[]; canForce: boolean; onForce: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [items.length]);
  return (
    <aside className="env">
      <div className="env-head">
        <small>WOKÓŁ CIEBIE</small>
        <b>{role}</b>
      </div>
      <div className="env-list">
        {items.map((it, i) => (
          <div key={i} className={'env-item' + (i === items.length - 1 ? ' last' : '')}>
            <span>{hm(it.time)}</span>
            <p>{it.text}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="env-foot">
        <span>Tu pojawia się to, co dzieje się dookoła — telefon tego nie pokazuje.</span>
        {canForce && (
          <button className="linkbtn light" onClick={onForce}>
            przyspiesz następne zdarzenie ›
          </button>
        )}
      </div>
    </aside>
  );
}
