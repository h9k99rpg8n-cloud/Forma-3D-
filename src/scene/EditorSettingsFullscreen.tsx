import {Accessibility, Move3d, SlidersHorizontal, Wrench, X, Zap} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {probeOpfsWorkspace} from '../storage/opfsStorage';
import {EditorSettings, SaveStatus} from '../types/forma';
import {GraphicsCapabilities} from './graphicsProbe';
import {AccessibilitySettingsTab} from './settings/AccessibilitySettingsTab';
import {EditorSettingsTab} from './settings/EditorSettingsTab';
import {GizmosSettingsTab} from './settings/GizmosSettingsTab';
import {ShortcutsSettingsTab} from './settings/ShortcutsSettingsTab';
import {stopSceneEventBleed} from './usePopoverHost';

type SettingsSectionId = 'editor' | 'gizmos' | 'accessibility' | 'shortcuts';

interface EditorSettingsFullscreenProps {
  open: boolean;
  settings: EditorSettings;
  saveStatus: SaveStatus;
  graphicsInfo: GraphicsCapabilities | null;
  onChangeSettings: (next: EditorSettings) => void;
  onSaveNow: () => void;
  onClose: () => void;
}

const SECTION_TABS: Array<{
  id: SettingsSectionId;
  label: string;
  Icon: typeof Wrench;
}> = [
  {id: 'editor', label: 'Editor', Icon: Wrench},
  {id: 'gizmos', label: 'Gizmos', Icon: Move3d},
  {id: 'accessibility', label: 'Accesibilidad', Icon: Accessibility},
  {id: 'shortcuts', label: 'Atajos', Icon: Zap},
];

export function EditorSettingsFullscreen({
  open,
  settings,
  saveStatus,
  graphicsInfo,
  onChangeSettings,
  onSaveNow,
  onClose,
}: EditorSettingsFullscreenProps) {
  const [activeTab, setActiveTab] = useState<SettingsSectionId>('editor');
  const [opfsReady, setOpfsReady] = useState<boolean | null>(null);
  const {mounted, closing} = useAnimatedPresence(open, true, 155);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    probeOpfsWorkspace()
      .then((status) => {
        if (active) setOpfsReady(status.supported && status.workspaceReady);
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ajustes del editor"
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className={`fixed inset-0 z-50 h-[100dvh] bg-[#0B0D12] text-[#F3F4F6] flex flex-col ${
        closing ? 'pointer-events-none animate-forma-screen-out' : 'animate-forma-screen'
      }`}
      style={{
        paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 12px) + 6px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <header className="shrink-0 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0F131D]/95 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <SlidersHorizontal className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#F3F4F6] truncate">
            Ajustes del editor
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Salir de ajustes"
          className="min-h-[44px] px-4 rounded-2xl bg-white/10 hover:bg-white/15 text-base font-semibold text-white flex items-center gap-1.5 cursor-pointer forma-press shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Salir</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 sm:px-6 py-4">
        <div className="max-w-2xl mx-auto">
          {activeTab === 'editor' && (
            <EditorSettingsTab
              settings={settings}
              saveStatus={saveStatus}
              graphicsInfo={graphicsInfo}
              opfsReady={opfsReady}
              onChangeSettings={onChangeSettings}
              onSaveNow={onSaveNow}
            />
          )}
          {activeTab === 'gizmos' && (
            <GizmosSettingsTab
              settings={settings}
              onChangeSettings={onChangeSettings}
            />
          )}
          {activeTab === 'accessibility' && (
            <AccessibilitySettingsTab
              settings={settings}
              onChangeSettings={onChangeSettings}
            />
          )}
          {activeTab === 'shortcuts' && (
            <ShortcutsSettingsTab
              settings={settings}
              onChangeSettings={onChangeSettings}
            />
          )}
        </div>
      </div>

      <nav
        role="tablist"
        aria-label="Categorías de ajustes"
        className="shrink-0 px-2.5 sm:px-6 pt-2 border-t border-white/10 bg-[#0D1119]/96"
        style={{paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 8px))'}}
      >
        <div className="max-w-2xl mx-auto grid grid-cols-4 gap-1.5">
          {SECTION_TABS.map(({id, label, Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`min-h-[58px] px-1.5 py-1.5 rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer forma-press ${
                  active
                    ? 'bg-blue-600 border-blue-400/70 text-white shadow-lg'
                    : 'bg-[#141821] border-white/10 text-[#D1D5DB] hover:bg-[#1A2130]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-base font-medium leading-none truncate max-w-full">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
