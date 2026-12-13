import {useCallback, useEffect, useState} from 'react';
import {EditorSettings} from '../types/forma';
import {
  DEFAULT_EDITOR_SETTINGS,
  loadEditorSettings,
  saveEditorSettings,
} from './editorSettingsStore';

export function useEditorSettings() {
  const [editorSettings, setEditorSettings] = useState<EditorSettings>(
    DEFAULT_EDITOR_SETTINGS
  );

  useEffect(() => {
    let active = true;
    loadEditorSettings().then((loaded) => {
      if (active) setEditorSettings(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateEditorSettings = useCallback((next: EditorSettings) => {
    setEditorSettings(next);
    void saveEditorSettings(next);
  }, []);

  return {editorSettings, updateEditorSettings};
}
