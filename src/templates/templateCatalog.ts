import {ProjectTemplate, TemplateKind} from '../types/forma';

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'empty',
    name: 'Vacío',
    shortDesc: 'Escena limpia desde cero',
    fullDesc: 'Proyecto limpio sin figuras previas. Ideal para comenzar libremente.',
    defaultObjects: [],
    accentHex: '#60A5FA',
  },
  {
    id: 'character',
    name: 'Personaje',
    shortDesc: 'Modelo humanoide editable',
    fullDesc:
      'Personaje modelado por piezas (cabeza, cabello, torso, cintura, brazos, piernas y botas) con color y material editables.',
    defaultObjects: [
      'Cabeza',
      'Cabello',
      'Torso',
      'Brazos',
      'Piernas',
      'Botas',
    ],
    accentHex: '#38BDF8',
  },
  {
    id: 'scene',
    name: 'Escenario',
    shortDesc: 'Castillo con torres y murallas',
    fullDesc:
      'Escenario tipo castillo con patio, cuatro torres con techos cónicos, murallas con almenas, portón de madera y torreón central.',
    defaultObjects: [
      'Patio',
      '4 torres + techos',
      'Murallas',
      'Portón',
      'Torreón central',
    ],
    accentHex: '#818CF8',
  },
];

export function getTemplateById(id: TemplateKind): ProjectTemplate {
  return PROJECT_TEMPLATES.find((tpl) => tpl.id === id) ?? PROJECT_TEMPLATES[0];
}
