import {PointerEvent} from 'react';

interface TimelineRulerBarProps {
  duration: number;
  pxPerSec: number;
  clipWidthPx: number;
  durationLabel: string;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
}

export function TimelineRulerBar({
  duration,
  pxPerSec,
  clipWidthPx,
  durationLabel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: TimelineRulerBarProps) {
  const wholeSeconds = Math.floor(duration + 1e-6);
  const interiorSeconds: number[] = [];
  for (let s = 0; s <= wholeSeconds; s++) {
    if (s < duration - 0.12) interiorSeconds.push(s);
  }
  const dotIntervals: number[] = [];
  for (let s = 0; s <= wholeSeconds; s++) dotIntervals.push(s);

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative h-7 border-b border-white/10 bg-[#131823] touch-none cursor-ew-resize"
    >
      {interiorSeconds.map((sec) => (
        <div
          key={sec}
          className="absolute top-0 bottom-0 flex items-center pointer-events-none"
          style={{left: `${sec * pxPerSec}px`}}
        >
          {sec > 0 && <span className="w-px h-2 self-end bg-white/20" />}
          <span className="pl-1 text-[11px] font-mono-tabular font-medium text-[#9CA3AF]">
            {sec}s
          </span>
        </div>
      ))}
      {dotIntervals.map((sec) =>
        [0.2, 0.4, 0.6, 0.8].map((frac) => {
          const t = sec + frac;
          if (t >= duration - 0.04) return null;
          return (
            <span
              key={`${sec}-${frac}`}
              className="absolute top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/25 pointer-events-none"
              style={{left: `${t * pxPerSec}px`}}
            />
          );
        })
      )}
      <div
        className="absolute top-0 bottom-0 flex items-center -translate-x-full pointer-events-none"
        style={{left: `${clipWidthPx}px`}}
      >
        <span className="pr-1 text-[11px] font-mono-tabular font-semibold text-sky-300">
          {durationLabel}
        </span>
        <span className="w-px h-full bg-sky-400/50" />
      </div>
    </div>
  );
}
