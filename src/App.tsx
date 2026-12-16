import {useCallback, useEffect, useRef, useState} from 'react';
import {BottomNav} from './components/BottomNav';
import {useAnimatedPresence} from './components/useAnimatedPresence';
import {CreateProjectModal} from './launcher/CreateProjectModal';
import {DeleteConfirmModal} from './launcher/DeleteConfirmModal';
import {LauncherScreen} from './launcher/LauncherScreen';
import {RenameProjectModal} from './launcher/RenameProjectModal';
import {SceneView} from './scene/SceneView';
import {LearnScreen} from './learn/LearnScreen';
import {cleanupOrphanedProjectAssets, cloneProjectBinaryAssets} from './projects/projectAssetLifecycle';
import {exportProjectBackup, parseBackupFile} from './projects/projectBackup';
import {
  applyProjectObjectsUpdate,
  applyProjectRename,
  buildDuplicateProject,
  buildProjectFromTemplate,
  CreateProjectInput,
  touchProjectLastUsed,
} from './projects/projectService';
import {UpdateDetailsModal} from './pwa/UpdateDetailsModal';
import {useAppUpdater} from './pwa/useAppUpdater';
import {usePwaPlatform} from './pwa/usePwaPlatform';
import {SettingsScreen} from './settings/SettingsScreen';
import {loadAllProjects, removeProjectRecord, saveProjectRecord} from './storage/projectStore';
import {TemplatesScreen} from './templates/TemplatesScreen';
import {
  AnimationClipRecord,
  NavTab,
  ProjectRecord,
  SaveStatus,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
  TemplateKind,
} from './types/forma';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('projects');
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [openedProject, setOpenedProject] = useState<ProjectRecord | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createTemplate, setCreateTemplate] = useState<TemplateKind>('empty');
  const [renameTarget, setRenameTarget] = useState<ProjectRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastAnim = useAnimatedPresence(Boolean(toast), toast, 145);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const projectsRef = useRef<ProjectRecord[]>([]);
  projectsRef.current = projects;
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingSavesRef = useRef(0);

  const platform = usePwaPlatform();
  const updater = useAppUpdater({
    onBeforeApplyUpdate: async () => {
      await saveQueueRef.current.catch(() => {});
    },
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const preventGestureZoom = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', preventGestureZoom, {passive: false});
    document.addEventListener('gesturechange', preventGestureZoom, {passive: false});
    return () => {
      document.removeEventListener('gesturestart', preventGestureZoom);
      document.removeEventListener('gesturechange', preventGestureZoom);
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadAllProjects()
      .then((list) => { if (active) setProjects(list); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleOpenCreateModal = (template: TemplateKind = 'empty') => {
    setCreateTemplate(template);
    setCreateOpen(true);
  };

  const handleCreateProject = async (input: CreateProjectInput) => {
    const next = buildProjectFromTemplate(input);
    const updatedList = await saveProjectRecord(next, projectsRef.current);
    projectsRef.current = updatedList;
    setProjects(updatedList);
    setActiveTab('projects');
    setSaveStatus('saved');
    setOpenedProject(next);
  };

  const handleRenameConfirm = async (project: ProjectRecord, nextName: string) => {
    const renamed = applyProjectRename(project, nextName);
    const updatedList = await saveProjectRecord(renamed, projectsRef.current);
    projectsRef.current = updatedList;
    setProjects(updatedList);
    showToast(`Renombrado a «${renamed.name}»`);
  };

  const handleDuplicate = async (project: ProjectRecord) => {
    try {
      const copy = await cloneProjectBinaryAssets(buildDuplicateProject(project));
      const updatedList = await saveProjectRecord(copy, projectsRef.current);
      projectsRef.current = updatedList;
      setProjects(updatedList);
      showToast(`Duplicado como «${copy.name}»`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo duplicar el proyecto.');
    }
  };

  const handleExport = async (project: ProjectRecord) => {
    try {
      await exportProjectBackup(project);
      showToast(`Respaldo de «${project.name}» exportado`);
    } catch {
      showToast('No se pudo exportar el respaldo');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const imported = await parseBackupFile(file);
      const updatedList = await saveProjectRecord(imported, projectsRef.current);
      projectsRef.current = updatedList;
      setProjects(updatedList);
      showToast(`Proyecto «${imported.name}» importado`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo importar el respaldo.');
    }
  };

  const handleConfirmDelete = async (project: ProjectRecord) => {
    try {
      const updatedList = await removeProjectRecord(project.id, projectsRef.current);
      projectsRef.current = updatedList;
      setProjects(updatedList);
      void cleanupOrphanedProjectAssets(project, updatedList);
      showToast(`Proyecto «${project.name}» eliminado`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el proyecto.');
    }
  };

  const handleSaveProjectObjects = useCallback(
    (
      projectId: string,
      objects: SceneObjectRecord[],
      selectedObjectId: string | null,
      sky?: SkySettings,
      thumbnailDataUrl?: string | null,
      folders?: SceneFolderRecord[],
      groups?: SceneGroupRecord[],
      animations?: AnimationClipRecord[],
      activeAnimationId?: string | null
    ): Promise<void> => {
      pendingSavesRef.current += 1;
      setSaveStatus('saving');

      const nextTask = saveQueueRef.current
        .catch(() => {})
        .then(async () => {
          const current = projectsRef.current.find((item) => item.id === projectId);
          if (!current) return;
          const updated = applyProjectObjectsUpdate(
            current, objects, selectedObjectId, sky, thumbnailDataUrl, folders, groups, animations, activeAnimationId
          );
          const updatedList = await saveProjectRecord(updated, projectsRef.current);
          projectsRef.current = updatedList;
          setProjects(updatedList);
          setOpenedProject((prev) => (prev && prev.id === projectId ? updated : prev));
        })
        .then(() => {
          pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
          if (pendingSavesRef.current === 0) {
            setSaveStatus('saved');
          }
        })
        .catch((err) => {
          pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
          if (pendingSavesRef.current === 0) {
            setSaveStatus('error');
          }
          throw err;
        });
      saveQueueRef.current = nextTask;
      return nextTask;
    },
    []
  );

  if (openedProject) {
    return (
      <SceneView
        project={openedProject}
        saveStatus={saveStatus}
        onSaveProjectObjects={handleSaveProjectObjects}
        onBack={() => setOpenedProject(null)}
      />
    );
  }

  return (
    <div className="h-[100dvh] app-shell flex flex-col overflow-hidden">
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y w-full">
        <div key={activeTab} className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 pb-safe-nav animate-forma-fade">
          {activeTab === 'projects' && (
            <LauncherScreen
              projects={projects}
              searchQuery={searchQuery}
              loading={loading}
              isOnline={platform.isOnline}
              pendingRelease={updater.pendingRelease}
              onSearchChange={setSearchQuery}
              onNewProject={handleOpenCreateModal}
              onImportFile={handleImportFile}
              onOpenProject={(proj) => {
                const touched = touchProjectLastUsed(proj);
                setSaveStatus('saved');
                setOpenedProject(touched);
                saveQueueRef.current = saveQueueRef.current
                  .catch(() => {})
                  .then(async () => {
                    const list = await saveProjectRecord(touched, projectsRef.current);
                    projectsRef.current = list;
                    setProjects(list);
                  });
              }}
              onRenameProject={setRenameTarget}
              onDuplicateProject={handleDuplicate}
              onExportProject={handleExport}
              onDeleteProject={setDeleteTarget}
              onViewUpdate={updater.openUpdateModal}
            />
          )}

          {activeTab === 'templates' && (
            <TemplatesScreen onUseTemplate={handleOpenCreateModal} />
          )}

          {activeTab === 'learn' && (
            <LearnScreen isStandalone={platform.isStandalone} />
          )}

          {activeTab === 'settings' && (
            <SettingsScreen
              projectCount={projects.length}
              platform={platform}
              updater={updater}
            />
          )}
        </div>
      </main>

      {toastAnim.mounted && toastAnim.latestData && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl bg-[#1E2536] border border-white/15 text-base font-medium text-white shadow-xl whitespace-nowrap truncate ${
            toastAnim.closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
          }`}
          style={{
            bottom: 'calc(4.75rem + max(env(safe-area-inset-bottom, 0px), 4px))',
            maxWidth: 'calc(100vw - 1.5rem - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))',
          }}
        >
          {toastAnim.latestData}
        </div>
      )}

      <BottomNav activeTab={activeTab} onSelect={setActiveTab} />

      <CreateProjectModal open={createOpen} initialTemplate={createTemplate} onClose={() => setCreateOpen(false)} onCreate={handleCreateProject} />
      <RenameProjectModal project={renameTarget} onClose={() => setRenameTarget(null)} onConfirm={handleRenameConfirm} />
      <DeleteConfirmModal project={deleteTarget} onClose={() => setDeleteTarget(null)} onConfirmDelete={handleConfirmDelete} />
      <UpdateDetailsModal release={updater.pendingRelease} open={updater.updateModalOpen} onUpdateNow={() => void updater.applyPendingUpdate()} onLater={updater.dismissUpdateLater} />
      <UpdateDetailsModal release={updater.justUpdatedRelease} open={!updater.updateModalOpen && Boolean(updater.justUpdatedRelease)} mode="installed" onUpdateNow={updater.dismissJustUpdated} onLater={updater.dismissJustUpdated} />
    </div>
  );
}
