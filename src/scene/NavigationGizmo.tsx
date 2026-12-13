import {memo, PointerEvent, useRef} from 'react';
import {AxisDirection} from './cameraController';

interface NavigationGizmoProps {
  quaternion: [number, number, number, number];
  onOrbit: (deltaX: number, deltaY: number) => void;
  onAlignAxis: (axis: AxisDirection) => void;
}

interface AxisHandle {
  id: AxisDirection;
  axisGroup: 'x' | 'y' | 'z';
  label: string;
  positive: boolean;
  vec: [number, number, number];
  color: string;
  darkBg: string;
}

const HANDLES: AxisHandle[] = [
  {id: '+x', axisGroup: 'x', label: 'X', positive: true, vec: [1, 0, 0], color: '#EF4444', darkBg: '#7F1D1D'},
  {id: '-x', axisGroup: 'x', label: '', positive: false, vec: [-1, 0, 0], color: '#EF4444', darkBg: '#27171B'},
  {id: '+y', axisGroup: 'y', label: 'Y', positive: true, vec: [0, 1, 0], color: '#22C55E', darkBg: '#14532D'},
  {id: '-y', axisGroup: 'y', label: '', positive: false, vec: [0, -1, 0], color: '#22C55E', darkBg: '#16271F'},
  {id: '+z', axisGroup: 'z', label: 'Z', positive: true, vec: [0, 0, 1], color: '#3B82F6', darkBg: '#1E3A8A'},
  {id: '-z', axisGroup: 'z', label: '', positive: false, vec: [0, 0, -1], color: '#3B82F6', darkBg: '#172033'},
];

function rotateByConjugateQuat(
  v: [number, number, number],
  q: [number, number, number, number]
): [number, number, number] {
  const qx = -q[0];
  const qy = -q[1];
  const qz = -q[2];
  const qw = q[3];

  const vx = v[0];
  const vy = v[1];
  const vz = v[2];

  const ix = qw * vx + qy * vz - qz * vy;
  const iy = qw * vy + qz * vx - qx * vz;
  const iz = qw * vz + qx * vy - qy * vx;
  const iw = -qx * vx - qy * vy - qz * vz;

  return [
    ix * qw + iw * -qx + iy * -qz - iz * -qy,
    iy * qw + iw * -qy + iz * -qx - ix * -qz,
    iz * qw + iw * -qz + ix * -qy - iy * -qx,
  ];
}

export const NavigationGizmo = memo(function NavigationGizmo({
  quaternion,
  onOrbit,
  onAlignAxis,
}: NavigationGizmoProps) {
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  const size = 68;
  const center = size / 2;
  const arm = 21;

  const projected = HANDLES.map((handle) => {
    const [cx, cy, cz] = rotateByConjugateQuat(handle.vec, quaternion);
    return {
      ...handle,
      sx: center + cx * arm,
      sy: center - cy * arm,
      depth: cz,
    };
  }).sort((a, b) => a.depth - b.depth);

  const camForwardWorld = rotateByConjugateQuat(
    [0, 0, 1],
    [-quaternion[0], -quaternion[1], -quaternion[2], quaternion[3]]
  );

  const resolveToggleAxis = (handle: AxisHandle): AxisDirection => {
    const [wx, wy, wz] = camForwardWorld;
    const dot =
      handle.axisGroup === 'x' ? wx : handle.axisGroup === 'y' ? wy : wz;
    if (handle.positive) {
      return dot > 0.92 ? (`-${handle.axisGroup}` as AxisDirection) : (`+${handle.axisGroup}` as AxisDirection);
    }
    return dot < -0.92 ? (`+${handle.axisGroup}` as AxisDirection) : (`-${handle.axisGroup}` as AxisDirection);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    const totalDist = Math.hypot(e.clientX - state.startX, e.clientY - state.startY);
    if (totalDist > 6) {
      state.moved = true;
    }
    if (state.moved) {
      onOrbit(dx, dy);
    }
    state.lastX = e.clientX;
    state.lastY = e.clientY;
  };

  const finishPointer = (e: PointerEvent<SVGSVGElement>, isCancel: boolean) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasTap = !isCancel && !state.moved;
    dragStateRef.current = null;

    if (!wasTap) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const localX = ((e.clientX - rect.left) / rect.width) * size;
    const localY = ((e.clientY - rect.top) / rect.height) * size;

    let best: (typeof projected)[number] | null = null;
    let bestScore = Infinity;
    for (const item of projected) {
      const dist = Math.hypot(localX - item.sx, localY - item.sy);
      if (dist <= 20) {
        const score = dist - item.depth * 3;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }

    if (best) {
      onAlignAxis(resolveToggleAxis(best));
    }
  };

  return (
    <div
      className="pointer-events-auto rounded-full bg-[#141821]/80 border border-white/12 shadow-lg touch-none select-none"
      style={{width: size, height: size}}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Gizmo de navegación X Y Z"
        className="block touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
      >
        <circle
          cx={center}
          cy={center}
          r={arm + 9}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
        />

        {projected.map((item) => {
          const isFront = item.depth >= -0.05;
          const radius = item.positive ? 10.5 : 7;
          return (
            <g key={item.id}>
              {item.positive && (
                <line
                  x1={center}
                  y1={center}
                  x2={item.sx}
                  y2={item.sy}
                  stroke={item.color}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeOpacity={isFront ? 0.95 : 0.45}
                />
              )}
              <circle
                cx={item.sx}
                cy={item.sy}
                r={radius}
                fill={item.positive ? item.color : item.darkBg}
                fillOpacity={item.positive ? (isFront ? 0.96 : 0.65) : 0.8}
                stroke={item.color}
                strokeWidth={item.positive ? 1.1 : 1.3}
                strokeOpacity={item.positive ? 0.9 : 0.6}
              />
              {item.positive && (
                <text
                  x={item.sx}
                  y={item.sy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0B0D12"
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="var(--font-display)"
                  style={{pointerEvents: 'none', userSelect: 'none'}}
                >
                  {item.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
});
