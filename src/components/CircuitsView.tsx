import React from 'react';
import { Plus, Trash2, Scale } from 'lucide-react';
import { BRK, CAB, CIRCUIT_TEMPLATES } from '../data/catalog';
import type { Circuit, ComputedModel, Room } from '../types/cad';

interface CircuitsViewProps {
  model: ComputedModel;
  rooms: Room[];
  is3Phase: boolean;
  onAddTemplate: (tpl: (typeof CIRCUIT_TEMPLATES)[number]) => void;
  onAddEmpty: () => void;
  onUpdateCircuit: (id: string, patch: Partial<Circuit>) => void;
  onDeleteCircuit: (id: string) => void;
  onAutoBalance: () => void;
}

export const CircuitsView: React.FC<CircuitsViewProps> = ({
  model,
  rooms,
  is3Phase,
  onAddTemplate,
  onAddEmpty,
  onUpdateCircuit,
  onDeleteCircuit,
  onAutoBalance,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#EDF0F3]">Быстрые шаблоны групп</h3>
            <p className="text-xs text-[#8C96A2]">
              Клик добавляет отходящую линию и автоматически размещает аппарат в щите
            </p>
          </div>
          <div className="flex gap-2">
            {is3Phase && (
              <button
                type="button"
                onClick={onAutoBalance}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E242C] hover:border-[#FF6B2C] border border-[#2D3540] text-xs font-medium text-[#CBD2DA]"
              >
                <Scale className="w-3.5 h-3.5 text-[#FF6B2C]" />
                Баланс фаз ({model.imb}%)
              </button>
            )}
            <button
              type="button"
              onClick={onAddEmpty}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FF6B2C] hover:bg-[#FF7D45] text-xs font-semibold text-[#111418]"
            >
              <Plus className="w-3.5 h-3.5" />
              Новая группа
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {CIRCUIT_TEMPLATES.map((t) => (
            <button
              key={t.n}
              type="button"
              onClick={() => onAddTemplate(t)}
              className="px-3 py-1.5 rounded-lg bg-[#12161B] hover:border-[#FF6B2C] border border-[#272D35] text-xs text-[#CBD2DA] transition-colors"
            >
              + {t.n} ({t.kw} кВт)
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#171B20] border border-[#272D35] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242A32]">
          <h3 className="text-base font-semibold text-[#EDF0F3]">Ведомость групповых линий</h3>
          <span className="text-xs font-mono text-[#8C96A2]">
            {model.circ.length} линий · {model.circ.reduce((s, x) => s + x.c.kw, 0).toFixed(1)} кВт
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#13171C] text-[#7A8490] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3 text-left">Обозн.</th>
                <th className="p-3 text-left">Наименование</th>
                <th className="p-3 text-left">Помещение</th>
                <th className="p-3 text-left">P, кВт</th>
                <th className="p-3 text-left">Фаз</th>
                <th className="p-3 text-left">Фаза</th>
                <th className="p-3 text-right">I, А</th>
                <th className="p-3 text-left">АВ</th>
                <th className="p-3 text-left">S, мм²</th>
                <th className="p-3 text-left">L, м</th>
                <th className="p-3 text-right">ΔU</th>
                <th className="p-3 text-left">Дифзащита</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {model.circ.map(({ c, pr }) => {
                const dev = model.dev.find((d) => d.cid === c.id);
                const lim = c.cat === 'light' ? 3 : 5;
                return (
                  <tr key={c.id} className="border-t border-[#20262E] hover:bg-[#1A1F26]">
                    <td className="p-2.5 font-mono font-semibold text-[#FF6B2C]">
                      {dev?.tag || '—'}
                    </td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={c.n}
                        onChange={(e) => onUpdateCircuit(c.id, { n: e.target.value })}
                        className="w-44 px-2.5 py-1.5 rounded bg-[#111418] border border-[#2B323B] text-[#EDF0F3]"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={c.rid || ''}
                        onChange={(e) =>
                          onUpdateCircuit(c.id, { rid: e.target.value || null })
                        }
                        className="w-32 px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B]"
                      >
                        <option value="">—</option>
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        value={c.kw}
                        onChange={(e) =>
                          onUpdateCircuit(c.id, { kw: Number(e.target.value) })
                        }
                        className="w-16 px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B] font-mono"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={c.ph}
                        onChange={(e) =>
                          onUpdateCircuit(c.id, {
                            ph: Number(e.target.value) as 1 | 3,
                            assign: Number(e.target.value) === 3 ? '3ф' : 'L1',
                          })
                        }
                        className="px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B]"
                      >
                        <option value={1}>1ф</option>
                        <option value={3} disabled={!is3Phase}>
                          3ф
                        </option>
                      </select>
                    </td>
                    <td className="p-2.5 font-mono">
                      {c.ph === 3 ? (
                        <span className="text-[#9BA4AE]">3ф</span>
                      ) : !is3Phase ? (
                        <span className="text-[#9BA4AE]">L1</span>
                      ) : (
                        <select
                          value={c.assign}
                          onChange={(e) =>
                            onUpdateCircuit(c.id, { assign: e.target.value })
                          }
                          className="px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B]"
                        >
                          <option value="L1">L1</option>
                          <option value="L2">L2</option>
                          <option value="L3">L3</option>
                        </select>
                      )}
                    </td>
                    <td className="p-2.5 text-right font-mono text-[#EDF0F3]">{pr.I}</td>
                    <td className="p-2.5">
                      <select
                        value={pr.brk}
                        onChange={(e) =>
                          onUpdateCircuit(c.id, { brk: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B] font-mono"
                      >
                        {BRK.map((b) => (
                          <option key={b} value={b}>
                            {pr.curve}
                            {b}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <select
                        value={pr.cab}
                        onChange={(e) =>
                          onUpdateCircuit(c.id, { cab: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B] font-mono"
                      >
                        {CAB.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={c.L}
                        onChange={(e) =>
                          onUpdateCircuit(c.id, { L: Number(e.target.value) })
                        }
                        className="w-16 px-2 py-1.5 rounded bg-[#111418] border border-[#2B323B] font-mono"
                      />
                    </td>
                    <td
                      className={`p-2.5 text-right font-mono font-semibold ${
                        pr.du > lim
                          ? 'text-[#FF5A46]'
                          : pr.du > lim * 0.7
                          ? 'text-[#FFB020]'
                          : 'text-[#4FBF8B]'
                      }`}
                    >
                      {pr.du}%
                    </td>
                    <td className="p-2.5 text-[#9BA4AE]">
                      {pr.needDiff ? 'АВДТ 30мА' : 'УЗО группы'}
                    </td>
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteCircuit(c.id)}
                        className="text-[#7A8490] hover:text-[#FF5A46]"
                        title="Удалить группу"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
