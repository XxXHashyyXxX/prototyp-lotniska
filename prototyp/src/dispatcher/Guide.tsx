import React, { useEffect, useLayoutEffect, useState } from 'react';

// Pomoce trybu szkoleniowego (wnioski z testów, cz. 4 pkt 5.4):
//  - krótki przewodnik po oknie głównym przy pierwszym uruchomieniu,
//  - wyróżnienie następnej sugerowanej akcji (pierścień + dymek).

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function useTargetRect(container: React.RefObject<HTMLElement>, target: string | null, scale: number) {
  const [rect, setRect] = useState<Rect | null>(null);
  useLayoutEffect(() => {
    if (!target) {
      setRect(null);
      return;
    }
    let raf = 0;
    const measure = () => {
      const c = container.current;
      const el = c?.querySelector(`[data-target="${target}"]`) as HTMLElement | null;
      if (!c || !el) setRect(null);
      else {
        const r = el.getBoundingClientRect();
        const cr = c.getBoundingClientRect();
        const nr = { left: (r.left - cr.left) / scale, top: (r.top - cr.top) / scale, width: r.width / scale, height: r.height / scale };
        setRect((old) =>
          old && Math.abs(old.left - nr.left) < 0.5 && Math.abs(old.top - nr.top) < 0.5 && Math.abs(old.width - nr.width) < 0.5 && Math.abs(old.height - nr.height) < 0.5 ? old : nr,
        );
      }
    };
    measure();
    const i = window.setInterval(measure, 250);
    return () => {
      clearInterval(i);
      cancelAnimationFrame(raf);
    };
  }, [container, target, scale]);
  return rect;
}

const W = 1440;
const H = 880;

function bubblePos(r: Rect, bw: number, place?: 'below' | 'above' | 'left' | 'right') {
  let p = place;
  if (!p) {
    if (r.top + r.height + 214 < H) p = 'below';
    else p = 'above';
    if (r.left + r.width + bw + 30 > W && r.height > 200) p = 'left';
  }
  let left = Math.min(Math.max(10, r.left + r.width / 2 - bw / 2), W - bw - 10);
  let top = r.top + r.height + 14;
  if (p === 'above') top = r.top - 14;
  if (p === 'left') {
    left = r.left - bw - 16;
    top = r.top + 10;
  }
  if (p === 'right') {
    left = r.left + r.width + 16;
    top = r.top + 10;
  }
  left = Math.min(Math.max(10, left), W - bw - 10);
  if (p === 'left' || p === 'right') top = Math.min(Math.max(10, top), H - 250);
  return { left, top, p };
}

export function HintBubble({
  container,
  scale,
  target,
  title,
  text,
  onDismiss,
}: {
  container: React.RefObject<HTMLElement>;
  scale: number;
  target: string;
  title: string;
  text: string;
  onDismiss: () => void;
}) {
  const r = useTargetRect(container, target, scale);
  if (!r) return null;
  const bw = 300;
  const { left, top, p } = bubblePos(r, bw);
  return (
    <>
      <div className="hint-ring" style={{ left: r.left - 5, top: r.top - 5, width: r.width + 10, height: r.height + 10 }} />
      <div className={'hint-bubble ' + p} style={{ left, top, width: bw }}>
        <div className="hint-title">💡 {title}</div>
        <div>{text}</div>
        <div className="hint-foot">
          <span>wskazówka trybu szkoleniowego</span>
          <button className="linkbtn" onClick={onDismiss}>
            Rozumiem, ukryj
          </button>
        </div>
      </div>
    </>
  );
}

export interface TourStep {
  target: string;
  title: string;
  text: string;
  place?: 'below' | 'above' | 'left' | 'right';
}

export const TOUR: TourStep[] = [
  {
    target: 'window',
    title: 'Witaj w planie operacyjnym',
    text: 'To krótki przewodnik po oknie dyspozytora (5 kroków). Pokażemy, na czym się skupić. Możesz go pominąć i uruchomić później z menu Pomoc.',
  },
  {
    target: 'alert-zone',
    title: '1. Zacznij od paska zdarzeń',
    text: 'Tu pojawia się wszystko, na co trzeba teraz zareagować — np. opóźnienie lotu. Pasek mówi, czego dotyczy zdarzenie, i ma przycisk z następnym krokiem.',
  },
  {
    target: 'plan',
    title: '2. Plan dnia',
    text: 'Każdy wiersz to stanowisko postojowe (miejsce, w którym stoi samolot), a litera obok to jego kategoria — jak duży samolot się zmieści. Prostokąt to przydział lotu. Czerwony = konflikt, pomarańczowy = opóźnienie lub zmiana. Kliknij prostokąt, żeby przenieść lot.',
    place: 'right',
  },
  {
    target: 'panel-right',
    title: '3. Co wymaga uwagi',
    text: 'Po prawej: konflikty (z przyciskiem „Wyjaśnij”), potwierdzenia pracowników (kto odebrał zmianę) i zgłoszenia od pracowników. Najważniejsze są na górze.',
    place: 'left',
  },
  {
    target: 'toolbar',
    title: '4. Bezpieczne zmiany',
    text: '„Nowa zmiana próbna” pozwala sprawdzić skutki, zanim ktokolwiek je zobaczy. Zmiany trafiają do pracowników dopiero po opublikowaniu. „Cofnij” (Ctrl+Z) i „Historia zmian” (Ctrl+H) pozwalają wrócić do wcześniejszego stanu.',
  },
  {
    target: 'training-toggle',
    title: '5. Tryb szkoleniowy',
    text: 'Gdy jest włączony, podpowiadamy następny krok, objaśniamy pojęcia po najechaniu myszą i automatycznie otwieramy wyjaśnienia konfliktów. Doświadczony dyspozytor może go wyłączyć. Słowniczek pojęć: F1.',
  },
];

export function Tour({
  container,
  scale,
  step,
  onStep,
  onClose,
}: {
  container: React.RefObject<HTMLElement>;
  scale: number;
  step: number;
  onStep: (n: number) => void;
  onClose: () => void;
}) {
  const s = TOUR[step];
  const r = useTargetRect(container, s.target === 'window' ? null : s.target, scale);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Enter' || e.key === 'ArrowRight') step + 1 < TOUR.length ? onStep(step + 1) : onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const bw = 360;
  const pos = r ? bubblePos(r, bw, s.place) : { left: W / 2 - bw / 2, top: H / 2 - 90, p: 'center' };
  return (
    <div className="tour-layer">
      {r ? <div className="tour-hole" style={{ left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 }} /> : <div className="tour-dim" />}
      <div className={'tour-card ' + pos.p} style={{ left: pos.left, top: pos.top, width: bw }}>
        <div className="tour-count">
          Przewodnik · {step + 1} / {TOUR.length}
        </div>
        <h3>{s.title}</h3>
        <p>{s.text}</p>
        <div className="tour-foot">
          <button className="btn ghostbtn" onClick={onClose}>
            Pomiń przewodnik
          </button>
          <span style={{ flex: 1 }} />
          {step > 0 && (
            <button className="btn" onClick={() => onStep(step - 1)}>
              Wstecz
            </button>
          )}
          <button className="btn primary" autoFocus onClick={() => (step + 1 < TOUR.length ? onStep(step + 1) : onClose())}>
            {step + 1 < TOUR.length ? 'Dalej' : 'Zaczynam pracę'}
          </button>
        </div>
      </div>
    </div>
  );
}
