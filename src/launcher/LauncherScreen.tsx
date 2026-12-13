import {Search, Upload, WifiOff, X} from 'lucide-react';
import {ChangeEvent, useRef} from 'react';
import {FormaLogo} from '../components/FormaLogo';
import {ProjectThumbnail} from '../projects/ProjectThumbnail';
import {UpdateEventBanner} from '../pwa/UpdateEventBanner';
import {PROJECT_TEMPLATES} from '../templates/templateCatalog';
import {
  APP_VERSION,
  ProjectRecord,
  TemplateKind,
  UpdateReleaseInfo,
} from '../types/forma';
import {ProjectCard} from './ProjectCard';

interface LauncherScreenProps {
  projects: ProjectRecord[];
  searchQuery: string;
  loading: boolean;
  isOnline: boolean;
  pendingRelease: UpdateReleaseInfo | null;
  onSearchChange: (value: string) => void;
  onNewProject: (template?: TemplateKind) => void;
  onImportFile: (file: File) => Promise<void>;
  onOpenProject: (project: ProjectRecord) => void;
  onRenameProject: (project: ProjectRecord) => void;
  onDuplicateProject: (project: ProjectRecord) => void;
  onExportProject: (project: ProjectRecord) => void;
  onDeleteProject: (project: ProjectRecord) => void;
  onViewUpdate: () => void;
}

export function LauncherScreen({
  projects,
  searchQuery,
  loading,
  isOnline,
  pendingRelease,
  onSearchChange,
  onNewProject,
  onImportFile,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onExportProject,
  onDeleteProject,
  onViewUpdate,
}: LauncherScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProjects = normalizedQuery
    ? projects.filter((p) => p.name.toLowerCase().includes(normalizedQuery))
    : projects;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      await onImportFile(file);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Launcher Header */}
      <header className="flex items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-3.5 min-w-0">
          <FormaLogo size={44} />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-xl font-bold text-[#F3F4F6] tracking-tight truncate">
                Forma-3D
              </h1>
              <span className="text-xs font-mono-tabular text-[#9CA3AF] shrink-0">
                {APP_VERSION}
              </span>
            </div>
            <p className="text-xs text-[#9CA3AF] truncate">
              Tu launcher de proyectos
            </p>
          </div>
        </div>

        {!isOnline && (
          <div className="flex items-center gap-1.5 text-xs text-amber-300 shrink-0">
            <WifiOff className="w-4 h-4" aria-hidden="true" />
            <span>Sin conexión</span>
          </div>
        )}
      </header>

      {/* Update Event Banner */}
      {pendingRelease && (
        <UpdateEventBanner release={pendingRelease} onView={onViewUpdate} />
      )}

      {/* Search & Primary CTA */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-5 h-5 text-[#9CA3AF] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar proyecto…"
            aria-label="Buscar proyecto"
            className="w-full min-h-[52px] rounded-2xl bg-[#141821] border border-white/10 pl-12 pr-12 text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="min-w-[44px] min-h-[44px] absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
          <button
            type="button"
            onClick={() => onNewProject('empty')}
            className="min-h-[54px] px-5 rounded-2xl bg-blue-600 text-white text-base font-semibold flex items-center justify-center hover:bg-blue-500 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <span>+ Nuevo proyecto</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[54px] px-5 rounded-2xl bg-[#141821] border border-white/12 text-[#E5E7EB] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#1A202D] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Importar respaldo</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.forma3d.json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {/* Empezar desde */}
      <section className="space-y-3" aria-labelledby="section-templates">
        <h2
          id="section-templates"
          className="font-display text-sm font-semibold text-[#D1D5DB]"
        >
          Empezar desde
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {PROJECT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onNewProject(tpl.id)}
              className="min-h-[104px] rounded-2xl bg-[#141821] border border-white/10 p-3 flex flex-col items-start gap-2.5 text-left hover:border-blue-500/50 hover:bg-[#181E2B] active:scale-[0.98] transition-all"
            >
              <ProjectThumbnail template={tpl.id} className="w-11 h-11" />
              <div className="min-w-0 w-full">
                <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                  {tpl.name}
                </p>
                <p className="text-[11px] text-[#9CA3AF] truncate">
                  {tpl.shortDesc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recientes */}
      <section className="space-y-3" aria-labelledby="section-recent">
        <div className="flex items-baseline justify-between">
          <h2
            id="section-recent"
            className="font-display text-sm font-semibold text-[#D1D5DB]"
          >
            Recientes
          </h2>
          <span className="text-xs font-mono-tabular text-[#9CA3AF]">
            {filteredProjects.length}{' '}
            {filteredProjects.length === 1 ? 'proyecto' : 'proyectos'}
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-[#141821] border border-white/10 p-6 text-center text-sm text-[#9CA3AF]">
            Cargando tus proyectos guardados…
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-2xl bg-[#141821] border border-white/10 p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-[#E5E7EB]">
              {normalizedQuery
                ? 'No encontramos proyectos con ese nombre'
                : 'Todavía no tienes proyectos'}
            </p>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              {normalizedQuery
                ? 'Prueba con otra palabra o borra la búsqueda.'
                : 'Toca «+ Nuevo proyecto» o elige una plantilla arriba para empezar.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onOpen={onOpenProject}
                onRename={onRenameProject}
                onDuplicate={onDuplicateProject}
                onExport={onExportProject}
                onDelete={onDeleteProject}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
