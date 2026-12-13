import {PlusSquare, Share} from 'lucide-react';

interface IosInstallGuideProps {
  isStandalone: boolean;
}

export function IosInstallGuide({isStandalone}: IosInstallGuideProps) {
  if (isStandalone) {
    return null;
  }

  return (
    <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-3.5">
      <div className="space-y-1">
        <h3 className="font-display text-base font-bold text-[#F3F4F6]">
          Instalar en iPhone
        </h3>
        <p className="text-xs text-[#9CA3AF] leading-relaxed">
          Safari en iPhone no usa un botón automático de instalación. Agrégala en dos pasos:
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-[#0F131D] border border-white/10 p-3 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <Share className="w-5 h-5 text-blue-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#F3F4F6]">1. Compartir</p>
            <p className="text-xs text-[#9CA3AF] leading-snug mt-0.5">
              Toca el ícono de Compartir en la barra de Safari.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[#0F131D] border border-white/10 p-3 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <PlusSquare className="w-5 h-5 text-blue-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#F3F4F6]">
              2. Añadir a pantalla de inicio
            </p>
            <p className="text-xs text-[#9CA3AF] leading-snug mt-0.5">
              Baja en el menú, tócalo y confirma con «Añadir».
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
