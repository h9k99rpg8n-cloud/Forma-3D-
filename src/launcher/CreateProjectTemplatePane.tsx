import {Check, Gauge, Layers} from 'lucide-react';
import {ProjectThumbnail} from '../projects/ProjectThumbnail';
import {PROJECT_TEMPLATES} from '../templates/templateCatalog';
import {TemplateKind} from '../types/forma';

interface CreateProjectTemplatePaneProps {
  template: TemplateKind;
  optimizedMode: boolean;
  onSelectTemplate: (template: TemplateKind) => void;
}

export function CreateProjectTemplatePane({
  template,
  optimizedMode,
  onSelectTemplate,
}: CreateProjectTemplatePaneProps) {
  const activeTemplate =
    PROJECT_TEMPLATES.find((item) => item.id === template) ?? PROJECT_TEMPLATES[0];

  return (
    <section
      aria-label="Plantillas de proyecto"
      className="rounded-3xl bg-[#141821] border border-white/10 p-4 space-y-3"
    >
      <div className="flex items-center gap-2">
        <Layers className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        <h2 className="text-base font-semibold text-[#F3F4F6]">Plantilla inicial</h2>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {PROJECT_TEMPLATES.map((item) => {
          const selected = template === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTemplate(item.id)}
              aria-pressed={selected}
              className={`min-h-[72px] rounded-2xl p-3 border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                selected
                  ? 'bg-blue-600/18 border-blue-500 text-white'
                  : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:border-white/25'
              }`}
            >
              <ProjectThumbnail template={item.id} className="w-12 h-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold truncate">{item.name}</p>
                <p className="text-xs text-[#9CA3AF] truncate">{item.shortDesc}</p>
              </div>
              {selected && (
                <span className="w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl bg-[#0F131D] border border-white/8 p-3 space-y-1">
        <p className="text-base font-semibold text-[#9CA3AF]">Base inicial de preparación</p>
        <p className="text-base text-[#E5E7EB] leading-snug">{activeTemplate.fullDesc}</p>
        <p className="text-sm text-[#9CA3AF] pt-1">
          El contenido final de plantillas llegará en próximas eras. Motor:{' '}
          <span className={optimizedMode ? 'text-emerald-300 font-medium' : 'text-[#D1D5DB]'}>
            {optimizedMode ? 'Modo optimizado (60 fps estable)' : 'Calidad estándar'}
          </span>
        </p>
      </div>
    </section>
  );
}

export function OptimizedModeToggle({
  optimizedMode,
  disabled,
  onToggle,
}: {
  optimizedMode: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      aria-pressed={optimizedMode}
      className={`w-full rounded-2xl p-3.5 border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
        optimizedMode
          ? 'bg-emerald-500/12 border-emerald-400/50 text-white'
          : 'bg-[#0F131D] border-white/12 text-[#E5E7EB] hover:border-white/25'
      }`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Gauge
          className={`w-5 h-5 mt-0.5 shrink-0 ${optimizedMode ? 'text-emerald-400' : 'text-[#9CA3AF]'}`}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-base font-semibold">Modo optimizado</p>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Escala segura para iPhone 11 y escenas grandes: reduce sombras pesadas y suavizado extra.
          </p>
        </div>
      </div>
      <span
        aria-hidden="true"
        className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 ${
          optimizedMode ? 'bg-emerald-500 justify-end' : 'bg-white/15 justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

export function CreateProjectHeader({
  submitting,
  onClose,
  BackIcon,
  SaveIcon,
}: {
  submitting: boolean;
  onClose: () => void;
  BackIcon: typeof Check;
  SaveIcon: typeof Check;
}) {
  return (
    <header
      className="shrink-0 bg-[#141821] border-b border-white/10"
      style={{
        paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 12px) + 6px)',
        paddingLeft: 'max(env(safe-area-inset-left, 0px), 12px)',
        paddingRight: 'max(env(safe-area-inset-right, 0px), 12px)',
      }}
    >
      <div className="max-w-5xl mx-auto pb-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={submitting}
          onClick={onClose}
          className="min-h-[44px] px-3 rounded-2xl bg-[#1C2230] border border-white/12 text-base font-medium text-[#E5E7EB] hover:bg-[#232B3C] disabled:opacity-50 flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <BackIcon className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>

        <div className="min-w-0 flex-1 text-center">
          <h1 id="creator-title" className="text-base font-bold text-[#F3F4F6] truncate">
            Nuevo proyecto
          </h1>
          <p className="text-xs text-[#9CA3AF] truncate">Gestor de proyectos 2.0</p>
        </div>

        <button
          type="submit"
          form="unity-project-form"
          disabled={submitting}
          className="min-h-[44px] px-4 rounded-2xl bg-blue-600 text-base font-semibold text-white hover:bg-blue-500 disabled:opacity-60 flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <SaveIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{submitting ? 'Creando…' : 'Crear'}</span>
        </button>
      </div>
    </header>
  );
}
