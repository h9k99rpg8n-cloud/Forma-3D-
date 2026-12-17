import {
  Box,
  Camera,
  Circle,
  Cone,
  Cylinder,
  Film,
  Globe,
  Grid3x3,
  Image as ImageIcon,
  Pill,
  Square,
  Type,
} from 'lucide-react';
import {LightKind, SceneObjectKind} from '../types/forma';

interface PrimitiveIconProps {
  kind: SceneObjectKind;
  className?: string;
}

const LIGHT_SVG_SRC: Record<LightKind, string> = {
  light_directional: '/luz-direccional.svg',
  light_point: '/luz-puntual.svg',
  light_spot: '/luz-foco.svg',
};

const MESH_ICONS = {
  cube: Box,
  uv_sphere: Globe,
  cylinder: Cylinder,
  capsule: Pill,
  cone: Cone,
  plane: Square,
  circle: Circle,
  grid: Grid3x3,
  delka_2d: ImageIcon,
  delka_3d: Film,
  text_3d: Type,
  camera_scene: Camera,
} as const;

function TorusSvgIcon({className = 'w-5 h-5'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="12" cy="12" rx="9" ry="5.5" />
      <ellipse cx="12" cy="12" rx="4" ry="2.1" />
    </svg>
  );
}

function PrismSvgIcon({className = 'w-5 h-5'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12,3.5 4.5,8 12,11.5 19.5,8" />
      <path d="M4.5 8v8L12 20.5 19.5 16V8" />
      <line x1="12" y1="11.5" x2="12" y2="20.5" />
    </svg>
  );
}

function SuzanneSvgIcon({className = 'w-5 h-5'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="4.5" cy="11.5" r="2.6" />
      <circle cx="19.5" cy="11.5" r="2.6" />
      <path d="M7 10.5a5 5 0 0 1 10 0v1.5a5 5 0 0 1-10 0z" />
      <ellipse cx="12" cy="15.5" rx="4.2" ry="3.2" />
      <circle cx="10" cy="10.2" r="0.8" fill="currentColor" />
      <circle cx="14" cy="10.2" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function getLightSvgSrc(kind: LightKind): string {
  return LIGHT_SVG_SRC[kind];
}

export function PrimitiveIcon({kind, className = 'w-5 h-5'}: PrimitiveIconProps) {
  if (
    kind === 'light_directional' ||
    kind === 'light_point' ||
    kind === 'light_spot'
  ) {
    return (
      <img
        src={LIGHT_SVG_SRC[kind]}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${className} object-contain bg-transparent select-none pointer-events-none`}
      />
    );
  }

  if (kind === 'torus') {
    return <TorusSvgIcon className={className} />;
  }

  if (kind === 'prism') {
    return <PrismSvgIcon className={className} />;
  }

  if (kind === 'suzanne') {
    return <SuzanneSvgIcon className={className} />;
  }

  const Icon = MESH_ICONS[kind] ?? Box;
  return (
    <Icon
      className={`${className} ${kind === 'capsule' ? '-rotate-45' : ''}`}
      strokeWidth={1.85}
      aria-hidden="true"
    />
  );
}
