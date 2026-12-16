import {Copy, Download, Pencil, Trash2} from 'lucide-react';
import {useMemo} from 'react';
import {formatProjectDate} from '../projects/projectService';
import {computeProjectRealStats} from '../projects/projectStats';
import {ProjectThumbnail} from '../projects/ProjectThumbnail';
import {formatBytes} from '../storage/storageQuota';
import {ProjectRecord} from '../types/forma';

interface ProjectCardProps {
  project: ProjectRecord;
  onOpen: (project: ProjectRecord) => void;
  onRename: (project: ProjectRecord) => void;
  onDuplicate: (project: ProjectRecord) => void;
  onExport: (project: ProjectRecord) => void;
  onDelete: (project: ProjectRecord) => void;
}

export function ProjectCard({
  project,
  onOpen,
  onRename,
  onDuplicate,
  onExport,
  onDelete,
}: ProjectCardProps) {
  const stats = useMemo(() => computeProjectRealStats(project), [project]);
  const objectLabel =
    stats.totalObjects === 1 ? '1 objeto' : `${stats.totalObjects} objetos`;
  const lightLabel =
    stats.lightCount === 1 ? '1 luz' : `${stats.lightCount} luces`;

  return (
    <article className="rounded-2xl bg-[#141821] border border-white/10 p-3.5 transition-colors hover:border-white/20">
      <button
        type="button"
        onClick={() => onOpen(project)}
        className="w-full text-left space-y-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/70 forma-press cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-h-[60px]">
          <ProjectThumbnail
            template={project.template}
            thumbnailDataUrl={project.thumbnailDataUrl}
            alt={`Captura de ${project.name}`}
            className="w-[76px] h-14 shrink-0"
          />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#F3F4F6] truncate">
                {project.name}
              </h3>
              <span className="text-[11px] font-mono-tabular text-[#9CA3AF] shrink-0">
                v{project.version}
              </span>
            </div>

            <p className="text-[11px] text-[#9CA3AF] font-mono-tabular truncate">
              <span>{objectLabel}</span>
              <span className="mx-1.5 text-white/25" aria-hidden="true">
                ·
              </span>
              <span>{lightLabel}</span>
              <span className="mx-1.5 text-white/25" aria-hidden="true">
                ·
              </span>
              <span>{formatBytes(project.sizeBytes)}</span>
              {project.optimizedMode && (
                <>
                  <span className="mx-1.5 text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-emerald-300 font-sans font-medium">Optimizado</span>
                </>
              )}
            </p>

            {(project.author || project.description) && (
              <p className="text-xs text-[#D1D5DB] truncate">
                {project.author ? `Por ${project.author}` : ''}
                {project.author && project.description ? ' — ' : ''}
                {project.description ?? ''}
              </p>
            )}

            <div className="text-[11px] text-[#9CA3AF] space-y-0.5">
              <p className="truncate">
                <span className="text-[#6B7280]">Creado: </span>
                <span className="font-mono-tabular">{formatProjectDate(project.createdAt)}</span>
              </p>
              <p className="truncate">
                <span className="text-[#6B7280]">Último uso: </span>
                <span className="font-mono-tabular">{formatProjectDate(project.updatedAt)}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#0F131D] border border-white/8 px-2.5 py-2 text-center">
          <div>
            <p className="text-[10px] text-[#9CA3AF]">Vértices</p>
            <p className="text-xs font-semibold text-[#F3F4F6] font-mono-tabular">
              {stats.vertices.toLocaleString('es-MX')}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#9CA3AF]">Aristas</p>
            <p className="text-xs font-semibold text-[#F3F4F6] font-mono-tabular">
              {stats.edges.toLocaleString('es-MX')}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#9CA3AF]">Caras</p>
            <p className="text-xs font-semibold text-[#F3F4F6] font-mono-tabular">
              {stats.faces.toLocaleString('es-MX')}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#9CA3AF]">Mallas</p>
            <p className="text-xs font-semibold text-[#F3F4F6] font-mono-tabular">
              {stats.meshCount.toLocaleString('es-MX')}
            </p>
          </div>
        </div>
      </button>

      <div className="mt-3 pt-2.5 border-t border-white/8 grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => onRename(project)}
          className="min-h-[44px] rounded-xl px-1.5 flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] font-medium text-[#D1D5DB] hover:bg-white/8 hover:text-white active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Renombrar</span>
        </button>

        <button
          type="button"
          onClick={() => onDuplicate(project)}
          className="min-h-[44px] rounded-xl px-1.5 flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] font-medium text-[#D1D5DB] hover:bg-white/8 hover:text-white active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Duplicar</span>
        </button>

        <button
          type="button"
          onClick={() => onExport(project)}
          className="min-h-[44px] rounded-xl px-1.5 flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] font-medium text-[#D1D5DB] hover:bg-white/8 hover:text-white active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Exportar</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(project)}
          className="min-h-[44px] rounded-xl px-1.5 flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] font-medium text-red-400 hover:bg-red-500/12 hover:text-red-300 active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Eliminar</span>
        </button>
      </div>
    </article>
  );
}
