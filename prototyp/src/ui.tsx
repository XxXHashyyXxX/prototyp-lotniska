import React, { useEffect, useRef, useState } from 'react';
import { GLOSSARY } from './glossary';

/** Pojęcie branżowe z dymkiem objaśnienia (aktywne w trybie szkoleniowym). */
export function Term({ k, on = true, children }: { k: string; on?: boolean; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  const timer = useRef<number>();
  const g = GLOSSARY[k];
  if (!on || !g) return <>{children}</>;
  return (
    <span
      className="term"
      onMouseEnter={() => (timer.current = window.setTimeout(() => setShow(true), 350))}
      onMouseLeave={() => {
        clearTimeout(timer.current);
        setShow(false);
      }}
    >
      {children}
      {show && (
        <span className="term-tip" role="tooltip">
          <b>{g.term}</b>
          {g.text}
        </span>
      )}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  width = 640,
  children,
  footer,
  dim = true,
}: {
  title: React.ReactNode;
  onClose: () => void;
  width?: number;
  children: React.ReactNode;
  footer?: React.ReactNode;
  dim?: boolean;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={'modal-back' + (dim ? '' : ' nodim')} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width }} role="dialog" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-head">
          <span>{title}</span>
          <button className="x" onClick={onClose} aria-label="Zamknij">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export interface ToastMsg {
  id: number;
  text: string;
  kind?: 'ok' | 'info' | 'warn';
}

let toastId = 1;
export function useToasts() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const push = (text: string, kind: ToastMsg['kind'] = 'info') => {
    const id = toastId++;
    setToasts((t) => [...t, { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  };
  return { toasts, push };
}

export function Toasts({ toasts }: { toasts: ToastMsg[] }) {
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={'toast ' + (t.kind ?? 'info')}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Symulowany telefon / tablet służbowy. */
export function Phone({
  children,
  time = '10:02',
  net = 'LTE',
  battery = '82%',
  shake = false,
  theme,
}: {
  children: React.ReactNode;
  time?: string;
  net?: string;
  battery?: string;
  shake?: boolean;
  theme?: 'dark' | 'orange' | 'lock';
}) {
  return (
    <div className={'phone' + (shake ? ' shake' : '') + (theme ? ' ' + theme : '')}>
      <div className="phone-status">
        <span>{time}</span>
        <span>
          {net} <span className="bars">▮▮▮</span> {battery}
        </span>
      </div>
      <div className="phone-screen">{children}</div>
    </div>
  );
}

/** Wymusza odświeżanie co `ms` (np. do odliczania). */
export function useTick(ms: number, active = true) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return;
    const i = window.setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(i);
  }, [ms, active]);
}

/** Skaluje element o stałym rozmiarze tak, by zmieścił się w oknie przeglądarki. */
export function useFitScale(w: number, h: number, margin = 16, max = 1.25) {
  const calc = () => Math.min(max, (window.innerWidth - margin * 2) / w, (window.innerHeight - margin * 2) / h);
  const [s, setS] = useState(calc);
  useEffect(() => {
    const r = () => setS(calc());
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  });
  return s;
}
