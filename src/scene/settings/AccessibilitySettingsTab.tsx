import {Accessibility, FlipHorizontal2, Scissors} from 'lucide-react';
import {ScaleAccessibilityControl} from '../../settings/ScaleAccessibilityControl';
import {EditorSettings} from '../../types/forma';
import {CutPlaneCustomizeSection} from '../CutPlaneCustomizeSection';
import {MirrorLineCustomizeSection} from '../MirrorLineCustomizeSection';

interface AccessibilitySettingsTabProps {
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
}

export function AccessibilitySettingsTab({
  settings,
  onChangeSettings,
}: AccessibilitySettingsTabProps) {
  return (
    <div className="space-y-6">
      <section className="space-y-2.5" aria-labelledby="a11y-mirror-section">
        <div className="flex items-center gap-2 px-1">
          <FlipHorizontal2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <h3
            id="a11y-mirror-section"
            className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]"
          >
            Espejo
          </h3>
        </div>
        <MirrorLineCustomizeSection
          settings={settings}
          onChangeSettings={onChangeSettings}
        />
      </section>

      <section className="space-y-2.5" aria-labelledby="a11y-cut-section">
        <div className="flex items-center gap-2 px-1">
          <Scissors className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          <h3
            id="a11y-cut-section"
            className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]"
          >
            Cortar
          </h3>
        </div>
        <CutPlaneCustomizeSection
          settings={settings}
          onChangeSettings={onChangeSettings}
        />
      </section>

      <section className="space-y-2.5" aria-labelledby="a11y-scale-section">
        <div className="flex items-center gap-2 px-1">
          <Accessibility className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <h3
            id="a11y-scale-section"
            className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]"
          >
            Escala y tacto
          </h3>
        </div>
        <ScaleAccessibilityControl
          scaleMode={settings.scaleMode}
          onChangeScaleMode={(scaleMode) => onChangeSettings({...settings, scaleMode})}
        />
      </section>
    </div>
  );
}
