import {ProjectThumbnail} from '../projects/ProjectThumbnail';
import {PROJECT_TEMPLATES} from './templateCatalog';
import {TemplateKind} from '../types/forma';

interface TemplatesScreenProps {
  onUseTemplate: (template: TemplateKind) => void;
}

export function TemplatesScreen({onUseTemplate}: TemplatesScreenProps) {
  return (
    <div className="space-y-6 pt-2">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold text-[#F3F4F6]">Plantillas</h1>
        <p className="text-base text-[#9CA3AF]">
          Bases de preparación para iniciar proyectos. El contenido final de plantillas llegará en futuras eras.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PROJECT_TEMPLATES.map((tpl) => (
          <article
            key={tpl.id}
            className="rounded-2xl bg-[#141821] border border-white/10 p-4 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-3.5">
                <ProjectThumbnail template={tpl.id} className="w-16 h-16" />
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-[#F3F4F6] truncate">
                    {tpl.name}
                  </h2>
                  <p className="text-xs text-[#9CA3AF]">
                    {tpl.shortDesc}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#D1D5DB] leading-relaxed">{tpl.fullDesc}</p>

              {tpl.defaultObjects.length > 0 && (
                <div className="pt-1">
                  <p className="text-xs font-semibold text-[#9CA3AF] mb-1.5">
                    Objetos incluidos
                  </p>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    {tpl.defaultObjects.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onUseTemplate(tpl.id)}
              className="w-full min-h-[48px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all"
            >
              Usar plantilla
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
