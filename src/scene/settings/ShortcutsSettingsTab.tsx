import {ArrowRight, Plus, RotateCcw, Trash2, Zap} from 'lucide-react';
import {useState} from 'react';
import {
  EditorSettings,
  EditorShortcutRule,
  ShortcutActionId,
  ShortcutTriggerId,
} from '../../types/forma';
import {
  createShortcutRule,
  DEFAULT_EDITOR_SHORTCUTS,
  getShortcutActionOption,
  getShortcutTriggerOption,
  SHORTCUT_ACTIONS,
  SHORTCUT_TRIGGERS,
} from '../shortcutsCatalog';

interface ShortcutsSettingsTabProps {
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
}

export function ShortcutsSettingsTab({
  settings,
  onChangeSettings,
}: ShortcutsSettingsTabProps) {
  const [draftTrigger, setDraftTrigger] = useState<ShortcutTriggerId>('two_finger_tap');
  const [draftAction, setDraftAction] = useState<ShortcutActionId>('add_light_point');

  const rules = settings.shortcuts;

  const updateRules = (nextRules: EditorShortcutRule[]) => {
    onChangeSettings({...settings, shortcuts: nextRules});
  };

  const handleAddRule = () => {
    const newRule = createShortcutRule(draftTrigger, draftAction);
    updateRules([...rules, newRule]);
  };

  const handleToggleRule = (id: string) => {
    updateRules(
      rules.map((r) => (r.id === id ? {...r, enabled: !r.enabled} : r))
    );
  };

  const handleChangeRuleTrigger = (id: string, trigger: ShortcutTriggerId) => {
    updateRules(rules.map((r) => (r.id === id ? {...r, trigger} : r)));
  };

  const handleChangeRuleAction = (id: string, action: ShortcutActionId) => {
    updateRules(rules.map((r) => (r.id === id ? {...r, action} : r)));
  };

  const handleDeleteRule = (id: string) => {
    updateRules(rules.filter((r) => r.id !== id));
  };

  const handleRestoreDefaults = () => {
    updateRules(DEFAULT_EDITOR_SHORTCUTS.map((r) => ({...r})));
  };

  const hasTwoFingerLight = rules.some(
    (r) => r.trigger === 'two_finger_tap' && r.action === 'add_light_point'
  );

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="flex items-start gap-2 min-w-0">
          <Zap className="w-4 h-4 text-violet-400 shrink-0 mt-1" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]">
              Atajos visuales
            </h3>
            <p className="text-base text-[#D1D5DB] leading-snug mt-0.5">
              Conecta un bloque de gesto con un bloque de acción para darle forma a tu proyecto al instante.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRestoreDefaults}
          className="min-h-[38px] px-2.5 rounded-xl bg-[#141821] border border-white/12 text-base font-semibold text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer forma-press"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ejemplo</span>
        </button>
      </div>

      {/* Constructor de bloques visual */}
      <section
        aria-label="Constructor visual de atajos"
        className="rounded-2xl bg-[#141821] border border-violet-400/25 p-4 space-y-3.5"
      >
        <p className="text-base font-bold text-[#F3F4F6]">Nuevo bloque de atajo</p>

        <div className="flex flex-col sm:flex-row sm:items-stretch gap-2.5">
          <label className="flex-1 rounded-xl bg-violet-500/15 border border-violet-400/40 p-3 space-y-1.5">
            <span className="block text-base font-bold text-violet-200">CUANDO</span>
            <select
              value={draftTrigger}
              onChange={(e) => setDraftTrigger(e.target.value as ShortcutTriggerId)}
              aria-label="Gesto o tecla activadora"
              className="forma-custom-select w-full min-h-[44px] rounded-lg bg-[#0F131D] border border-violet-400/35 px-2.5 text-base font-semibold text-white focus:outline-none cursor-pointer"
            >
              {SHORTCUT_TRIGGERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center justify-center shrink-0 py-0.5">
            <ArrowRight
              className="w-5 h-5 text-[#9CA3AF] rotate-90 sm:rotate-0"
              aria-hidden="true"
            />
          </div>

          <label className="flex-1 rounded-xl bg-amber-500/15 border border-amber-400/40 p-3 space-y-1.5">
            <span className="block text-base font-bold text-amber-200">ENTONCES</span>
            <select
              value={draftAction}
              onChange={(e) => setDraftAction(e.target.value as ShortcutActionId)}
              aria-label="Acción a ejecutar"
              className="forma-custom-select w-full min-h-[44px] rounded-lg bg-[#0F131D] border border-amber-400/35 px-2.5 text-base font-semibold text-white focus:outline-none cursor-pointer"
            >
              {SHORTCUT_ACTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
          <span className="text-base text-[#9CA3AF]">
            {getShortcutTriggerOption(draftTrigger).hint}
          </span>
          <button
            type="button"
            onClick={handleAddRule}
            className="min-h-[44px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-base font-bold inline-flex items-center gap-1.5 cursor-pointer forma-press shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Crear atajo</span>
          </button>
        </div>

        {!hasTwoFingerLight && (
          <button
            type="button"
            onClick={() =>
              updateRules([
                ...rules,
                createShortcutRule('two_finger_tap', 'add_light_point'),
              ])
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0F131D] border border-amber-400/30 text-base font-semibold text-amber-200 hover:bg-amber-500/10 cursor-pointer forma-press"
          >
            + Rápido: Toque con 2 dedos → Generar luz puntual
          </button>
        )}
      </section>

      {/* Lista de bloques activos */}
      <section className="space-y-2.5" aria-label="Atajos creados">
        <p className="px-1 text-base font-semibold text-[#9CA3AF]">
          Tus atajos ({rules.length})
        </p>

        {rules.length === 0 ? (
          <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 text-center space-y-1">
            <p className="text-base font-semibold text-[#F3F4F6]">Sin atajos todavía</p>
            <p className="text-base text-[#9CA3AF]">
              Arma tu primer bloque arriba o toca «Ejemplo».
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rules.map((rule) => {
              const actionOpt = getShortcutActionOption(rule.action);
              return (
                <div
                  key={rule.id}
                  className={`rounded-2xl bg-[#141821] border p-3.5 space-y-3 transition-opacity ${
                    rule.enabled
                      ? 'border-white/15 opacity-100'
                      : 'border-white/8 opacity-60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 rounded-xl bg-violet-500/15 border border-violet-400/35 px-3 py-2 flex items-center gap-2 min-w-0">
                      <span className="text-base font-bold text-violet-200 shrink-0">
                        Si
                      </span>
                      <select
                        value={rule.trigger}
                        onChange={(e) =>
                          handleChangeRuleTrigger(rule.id, e.target.value as ShortcutTriggerId)
                        }
                        aria-label="Editar gesto del atajo"
                        className="forma-custom-select flex-1 min-w-0 bg-transparent text-base font-semibold text-white focus:outline-none cursor-pointer"
                      >
                        {SHORTCUT_TRIGGERS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <ArrowRight
                      className="w-4 h-4 text-[#9CA3AF] shrink-0 self-center rotate-90 sm:rotate-0"
                      aria-hidden="true"
                    />

                    <div
                      className="flex-1 rounded-xl border px-3 py-2 flex items-center gap-2 min-w-0"
                      style={{
                        backgroundColor: `${actionOpt.accentHex}1F`,
                        borderColor: `${actionOpt.accentHex}66`,
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{backgroundColor: actionOpt.accentHex}}
                        aria-hidden="true"
                      />
                      <select
                        value={rule.action}
                        onChange={(e) =>
                          handleChangeRuleAction(rule.id, e.target.value as ShortcutActionId)
                        }
                        aria-label="Editar acción del atajo"
                        className="forma-custom-select flex-1 min-w-0 bg-transparent text-base font-semibold text-white focus:outline-none cursor-pointer"
                      >
                        {SHORTCUT_ACTIONS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.enabled}
                      onClick={() => handleToggleRule(rule.id)}
                      className={`min-h-[40px] px-3 rounded-xl text-base font-semibold cursor-pointer forma-press ${
                        rule.enabled
                          ? 'bg-emerald-600/25 border border-emerald-400/60 text-emerald-200'
                          : 'bg-[#0F131D] border border-white/10 text-[#9CA3AF]'
                      }`}
                    >
                      {rule.enabled ? 'Activo' : 'Pausado'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      aria-label="Eliminar atajo"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0F131D] border border-rose-400/25 text-base font-semibold text-rose-300 hover:bg-rose-500/15 inline-flex items-center gap-1.5 cursor-pointer forma-press"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Quitar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
