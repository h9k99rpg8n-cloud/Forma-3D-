import {BookOpen, Clock} from 'lucide-react';
import {APP_VERSION} from '../types/forma';
import {IosInstallGuide} from './IosInstallGuide';

interface LearnScreenProps {
  isStandalone: boolean;
}

export function LearnScreen({isStandalone}: LearnScreenProps) {
  return (
    <div className="space-y-6 pt-2">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F3F4F6]">Aprendizaje</h1>
        <p className="text-sm text-[#9CA3AF]">
          Centro de guías y documentación de Forma-3D {APP_VERSION}.
        </p>
      </header>

      <section className="rounded-3xl bg-[#141821] border border-white/12 p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 text-blue-400" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-blue-300">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Próximamente</span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#F3F4F6]">
              Documentación completa de Forma-3D
            </h2>
            <p className="text-sm text-[#D1D5DB] leading-relaxed">
              Aquí aparecerán las guías ilustradas paso a paso con capturas reales de cada herramienta:
              modelado, edición por cara/vértice/arista, luces, cielo, materiales, texturas y exportación OBJ/GLB.
            </p>
          </div>
        </div>
      </section>

      <IosInstallGuide isStandalone={isStandalone} />
    </div>
  );
}
