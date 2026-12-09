import type { LearnerQuizMarker } from '@univerwin/contracts/types';
import { useRef, useState, type PointerEvent } from 'react';
import { formatClock } from '../courses/next-action';
import { pointerShare, sliderText } from './player-rules';

type Props = {
  time: number;
  duration: number;
  limit: number;
  free: boolean;
  markers: readonly LearnerQuizMarker[];
  onSeek: (target: number) => void;
};

/** P-07: seek bar with the reachable zone and quiz markers; a real slider (06c #11). */
export function SeekBar({ time, duration, limit, free, markers, onSeek }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? time;
  const percent = (seconds: number) =>
    `${duration > 0 ? (Math.min(seconds, duration) / duration) * 100 : 0}%`;

  const pointerTime = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    return pointerShare(event.clientX, box.x, box.width, rtl) * duration;
  };

  return (
    <div
      ref={bar}
      role="slider"
      tabIndex={0}
      aria-label="Position"
      aria-valuemin={0}
      aria-valuemax={Math.floor(limit)}
      aria-valuenow={Math.floor(Math.min(shown, limit))}
      aria-valuetext={sliderText(shown, duration, limit, free)}
      className="relative flex h-6 cursor-pointer touch-none items-center rounded"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        bar.current?.focus();
        setDrag(pointerTime(event));
      }}
      onPointerMove={(event) => {
        if (drag !== null) setDrag(pointerTime(event));
      }}
      onPointerUp={(event) => {
        if (drag === null) return;
        setDrag(null);
        onSeek(pointerTime(event));
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <div className="absolute inset-x-0 h-1.5 rounded-full bg-slate-600" />
      <div
        className="absolute start-0 h-1.5 rounded-full bg-indigo-50"
        style={{ inlineSize: percent(limit) }}
      />
      <div
        className="absolute start-0 h-1.5 rounded-full bg-indigo-600"
        style={{ inlineSize: percent(shown) }}
      />
      {markers.map((marker) => (
        <div
          key={marker.quizId}
          title={`Quiz à ${formatClock(marker.atSecond)}, ${marker.submitted ? 'fait' : 'à faire'}`}
          className={`absolute size-2.5 rotate-45 border-2 border-slate-900 ${marker.submitted ? 'bg-emerald-500' : 'bg-amber-500'}`}
          style={{ insetInlineStart: `calc(${percent(marker.atSecond)} - 5px)` }}
        />
      ))}
      <div
        className="absolute size-4 rounded-full bg-white shadow-[0_0_0_3px_rgb(79_70_229/0.5)]"
        style={{ insetInlineStart: `calc(${percent(shown)} - 8px)` }}
      />
    </div>
  );
}
