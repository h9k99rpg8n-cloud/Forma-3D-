import {BookOpen, Compass, Sparkles} from 'lucide-react';
import {APP_VERSION} from '../types/forma';
import {IosInstallGuide} from './IosInstallGuide';

interface LearnScreenProps {
  isStandalone: boolean;
}

const GUIDE_ITEMS = [
  {
    title: 'Escena, Carpetas y Grupos',
    detail: 'Organiza en carpetas anidadas (arrastra un objeto seleccionado con el dedo hacia una carpeta), agrupa varios objetos con Multiselección y bloquea, duplica o elimina cualquier elemento.',
  },
  {
    title: 'Medios: Delka 2D y Delka 3D',
    detail: 'Abre Medios para importar una foto (Delka 2D) o un video fluido (Delka 3D), transformarlos en la escena y aplicarles filtros en tiempo real (Neblina, Borroso o Distorsionado).',
  },
  {
    title: 'Texto 3D',
    detail: 'Crea texto con volumen real desde Texto 3D: edita el contenido al momento, ajusta tamaño y altura numéricos, inclina con Ángulo y cambia su material igual que un cubo.',
  },
  {
    title: 'Navegación táctil',
    detail: 'Arrastra con 1 dedo para orbitar, pellizca para acercar/alejar y usa 2 dedos para desplazar la vista.',
  },
  {
    title: 'Modelado, Segmentos y Figuras nuevas',
    detail: 'Crea cubos, planos, círculos, cuadrículas, esferas, cilindros o Prisma. En cubos y planos (y figuras curvas) toca Segmentos para ajustar rebanadas exactas en el menú superior.',
  },
  {
    title: 'Luces y Materiales de Three.js',
    detail: 'Las luces tienen puntito central tocable y radio rotable/escalable. Materiales incluye Estándar, Físico PBR, Phong, Lambert, Toon, Básico, Normales, Cristal, Cromo, Tela, Tornasol, Metalidad y Barniz.',
  },
  {
    title: 'Cámara activa, Vista previa y Cuadrito',
    detail: 'Agrega una Cámara desde la escena: muévela, rótala y escala su Radio, usa Vista previa bajo el gizmo, activa el Cuadrito en Ajustes, aplica filtros o anímala con keyframes.',
  },
  {
    title: 'Huesos en Modelado y Animación',
    detail: 'En Modelado toca Huesos para crear, mover, rotar o eliminar huesos dentro de tu objeto. En Animación abre el editor completo con jerarquía, radio de influencia y keyframes por hueso.',
  },
  {
    title: 'Espejo con cámara trasera y Cortar',
    detail: 'Al activar Espejo verás una camarita mostrando el lado reflejado en tiempo real sin tener que girar toda la vista.',
  },
  {
    title: 'Animación 2.0 y Keyframes',
    detail: 'Crea clips con duración opcional, haz pequeña la línea de tiempo, recorta o borra clips, copia/duplica keyframes y elige curva Lineal, Normal o Editada.',
  },
  {
    title: 'Ajustes en 4 botones abajo y Atajos',
    detail: 'Ajustes del editor ahora tiene sus 4 botones (Editor, Gizmos, Accesibilidad y Atajos) abajo para usar con una mano en teléfono.',
  },
  {
    title: 'Gestor 2.0 y Web App 2.0',
    detail: 'Elige plantilla inicial opcional antes de crear o ocúltala para ir directo. Busca e instala actualizaciones desde Ajustes sin perder proyectos locales.',
  },
];

export function LearnScreen({isStandalone}: LearnScreenProps) {
  return (
    <div className="space-y-6 pt-2">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F3F4F6]">Aprendizaje</h1>
        <p className="text-sm text-[#9CA3AF]">
          Guía práctica de herramientas de Forma-3D {APP_VERSION}.
        </p>
      </header>

      <section className="rounded-3xl bg-[#141821] border border-white/12 p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 text-blue-400" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-blue-300">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Referencia v{APP_VERSION}</span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#F3F4F6]">
              Cómo trabajar en la escena 3D
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {GUIDE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl bg-[#0F131D] border border-white/8 p-3.5 space-y-1"
            >
              <h3 className="text-sm font-semibold text-[#F3F4F6]">{item.title}</h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-disabled="true"
        className="rounded-3xl bg-[#141821]/70 border border-white/10 p-5 flex items-center justify-between gap-3 opacity-75"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#F3F4F6] truncate">
              Documentación interactiva completa
            </h2>
            <p className="text-xs text-[#9CA3AF] truncate">
              Espacio reservado para próximas guías paso a paso.
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold bg-white/6 border border-white/12 text-[#9CA3AF]">
          Próximamente
        </span>
      </section>

      <IosInstallGuide isStandalone={isStandalone} />
    </div>
  );
}
