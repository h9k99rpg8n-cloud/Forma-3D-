import {RadialAngleDial} from './RadialAngleDial';

interface SkyRotationDialProps {
  value: number;
  onPreview: (deg: number) => void;
  onCommit: (deg: number) => void;
}

export function SkyRotationDial({value, onPreview, onCommit}: SkyRotationDialProps) {
  return (
    <RadialAngleDial
      value={value}
      title="Rotación"
      ariaLabel="Rotación visual del cielo en grados"
      inputAriaLabel="Rotación del cielo en grados"
      accentHex="#38BDF8"
      onPreview={onPreview}
      onCommit={onCommit}
    />
  );
}
