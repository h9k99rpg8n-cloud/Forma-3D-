import {BookOpen, FolderKanban, Layers, Settings} from 'lucide-react';
import {NavTab} from '../types/forma';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
}

const NAV_ITEMS: {id: NavTab; label: string; icon: typeof FolderKanban}[] = [
  {id: 'projects', label: 'Proyectos', icon: FolderKanban},
  {id: 'templates', label: 'Plantillas', icon: Layers},
  {id: 'learn', label: 'Aprendizaje', icon: BookOpen},
  {id: 'settings', label: 'Ajustes', icon: Settings},
];

export function BottomNav({activeTab, onSelect}: BottomNavProps) {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-40 px-4 bottom-nav-safe pointer-events-none"
    >
      <div className="forma-glass-nav pointer-events-auto max-w-md mx-auto grid grid-cols-4 h-16 mb-2 rounded-full p-1.5">
        {NAV_ITEMS.map(({id, label, icon: Icon}) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={active ? 'page' : undefined}
              className={`forma-press flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/70 ${
                active ? 'forma-glass-tab-active text-white' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
              <span className="text-[10.5px] font-medium whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
