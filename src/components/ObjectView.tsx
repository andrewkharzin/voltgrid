import React, { useState } from 'react';
import { Plus, Trash2, Layers, Cpu } from 'lucide-react';
import { BRANDS, DEVICE_PRESETS, ROOM_TYPES, WIRE_WAYS } from '../data/catalog';
import type { AppState, ComputedModel, ConsumerDevice, ProjectConfig, Room } from '../types/cad';

interface ObjectViewProps {
  state: AppState;
  model: ComputedModel;
  onUpdateProject: (patch: Partial<ProjectConfig>) => void;
  onAddFloor: () => void;
  onDeleteFloor: (fid: string) => void;
  onSaveRoom: (room: Room, isNew: boolean) => void;
  onDeleteRoom: (rid: string) => void;
  onAutoGenerateCircuits: () => void;
}

export const ObjectView: React.FC<ObjectViewProps> = ({
  state,
  model,
  onUpdateProject,
  onAddFloor,
  onDeleteFloor,
  onSaveRoom,
  onDeleteRoom,
  onAutoGenerateCircuits,
}) => {
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [isNewRoom, setIsNewRoom] = useState(false);

  const pj = state.pj;
  const totalArea = state.rooms.reduce((s, r) => s + r.area, 0);

  const openNewRoom = (fid: string) => {
    setIsNewRoom(true);
    setEditingRoom({
      id: 'r_' + Date.now(),
      fid,
      name: 'Новое помещение',
      type: 'living',
      area: 18,
      perim: 17,
      h: 3,
      dist: 12,
      wire: 'hidden',
      wet: 0,
      ku: 0.7,
      devs: [{ n: 'Розеточная группа', kw: 2.0, q: 1, ph: 1, cat: 'socket', mot: false }],
    });
  };

  const openEditRoom = (r: Room) => {
    setIsNewRoom(false);
    setEditingRoom(JSON.parse(JSON.stringify(r)));
  };

  const addPresetToModal = (p: (typeof DEVICE_PRESETS)[number]) => {
    if (!editingRoom) return;
    setEditingRoom({
      ...editingRoom,
      devs: [...editingRoom.devs, { n: p.n, kw: p.kw, q: 1, ph: p.ph, cat: p.cat, mot: p.mot }],
    });
  };

  const updateModalDev = (idx: number, patch: Partial<ConsumerDevice>) => {
    if (!editingRoom) return;
    const next = editingRoom.devs.slice();
    next[idx] = { ...next[idx], ...patch };
    setEditingRoom({ ...editingRoom, devs: next });
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7A8490]">Площадь объекта</div>
          <div className="text-2xl font-mono font-semibold text-[#EDF0F3] mt-1">
            {totalArea.toFixed(0)} м²
          </div>
          <div className="text-xs text-[#8C96A2] mt-1">
            {state.rooms.length} помещений · {state.floors.length} этажей
          </div>
        </div>
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7A8490]">Установленная P</div>
          <div className="text-2xl font-mono font-semibold text-[#EDF0F3] mt-1">
            {model.Pinst.toFixed(1)} кВт
          </div>
          <div className="text-xs text-[#8C96A2] mt-1">
            {state.rooms.reduce((s, r) => s + r.devs.length, 0)} групп потребителей
          </div>
        </div>
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7A8490]">Расчётная (с Ku)</div>
          <div className="text-2xl font-mono font-semibold text-[#FF6B2C] mt-1">
            {model.Pcalc.toFixed(1)} кВт
          </div>
          <div className="text-xs text-[#8C96A2] mt-1">
            разрешено {pj.P} кВт · ток {model.Iin.toFixed(1)} А
          </div>
        </div>
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7A8490]">Кабель по трассам</div>
          <div className="text-2xl font-mono font-semibold text-[#EDF0F3] mt-1">
            {model.cableTotal} м
          </div>
          <div className="text-xs text-[#8C96A2] mt-1">
            {model.aggC.length} типоразмеров
          </div>
        </div>
      </div>

      {/* Passport + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#EDF0F3]">Паспорт электроустановки</h3>
            <span className="text-xs font-mono text-[#7A8490]">Ввод и корпус</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">Название объекта</label>
              <input
                type="text"
                value={pj.name}
                onChange={(e) => onUpdateProject({ name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">Фазность ввода</label>
              <select
                value={pj.ph}
                onChange={(e) => onUpdateProject({ ph: Number(e.target.value) as 1 | 3 })}
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
              >
                <option value={1}>1ф · 230 В</option>
                <option value={3}>3ф · 400 В</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">Система заземления</label>
              <select
                value={pj.earth}
                onChange={(e) =>
                  onUpdateProject({ earth: e.target.value as ProjectConfig['earth'] })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
              >
                <option value="TN-S">TN-S</option>
                <option value="TN-C-S">TN-C-S</option>
                <option value="TT">TT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">P разреш., кВт</label>
              <input
                type="number"
                min={1}
                max={400}
                step={0.5}
                value={pj.P}
                onChange={(e) => onUpdateProject({ P: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">Ввод</label>
              <select
                value={pj.entry}
                onChange={(e) =>
                  onUpdateProject({ entry: e.target.value as 'cable' | 'air' })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
              >
                <option value="cable">В земле</option>
                <option value="air">Воздушный СИП</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">Мод. / рейка</label>
              <select
                value={pj.rail}
                onChange={(e) =>
                  onUpdateProject({ rail: Number(e.target.value) as 12 | 18 | 24 })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm font-mono"
              >
                <option value={12}>12 мод.</option>
                <option value={18}>18 мод.</option>
                <option value={24}>24 мод.</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#7A8490] mb-1">Бренд аппаратов</label>
              <select
                value={pj.brand}
                onChange={(e) => onUpdateProject({ brand: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
              >
                {Object.entries(BRANDS).map(([k, b]) => (
                  <option key={k} value={k}>
                    {b.n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#242A32]">
            {(
              [
                ['mainIn', 'Вводной АВ QF0'],
                ['spd', 'УЗИП класс II'],
                ['relay', 'Реле напряжения'],
                ['meter', 'Счётчик 3ф DIN'],
              ] as const
            ).map(([k, label]) => {
              const checked = k === 'mainIn' ? pj.mainIn : pj.opts[k];
              return (
                <label key={k} className="flex items-center gap-2 text-xs text-[#CBD2DA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (k === 'mainIn') onUpdateProject({ mainIn: e.target.checked });
                      else
                        onUpdateProject({
                          opts: { ...pj.opts, [k]: e.target.checked },
                        });
                    }}
                    className="accent-[#FF6B2C] w-4 h-4 rounded"
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Floors & Rooms Summary */}
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#EDF0F3]">
              <Layers className="w-4 h-4 text-[#FF6B2C]" />
              Этажи и помещения
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onAddFloor}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E242B] hover:border-[#FF6B2C] border border-[#2E3640] text-xs font-medium text-[#CBD2DA]"
              >
                <Plus className="w-3.5 h-3.5" />
                Этаж
              </button>
              <button
                type="button"
                onClick={onAutoGenerateCircuits}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6B2C] hover:bg-[#FF7D45] text-xs font-semibold text-[#111418]"
              >
                <Cpu className="w-3.5 h-3.5" />
                Сгенерировать группы
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {state.floors.map((f) => {
              const rooms = state.rooms.filter((r) => r.fid === f.id);
              return (
                <div
                  key={f.id}
                  className="rounded-lg border border-[#262D36] bg-[#12161B] overflow-hidden"
                >
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#161B22] border-b border-[#222830]">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-semibold text-[#EDF0F3]">{f.name}</span>
                      <span className="font-mono text-[#7A8490]">
                        {rooms.length} пом · {rooms.reduce((s, r) => s + r.area, 0)} м²
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openNewRoom(f.id)}
                        className="text-xs text-[#FF6B2C] hover:underline"
                      >
                        + помещение
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFloor(f.id)}
                        className="text-[#7A8490] hover:text-[#FF5A46]"
                        title="Удалить этаж"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3">
                    {rooms.map((r) => {
                      const kw = r.devs.reduce((s, d) => s + d.kw * d.q, 0);
                      return (
                        <div
                          key={r.id}
                          onClick={() => openEditRoom(r)}
                          className="p-3 rounded-lg border border-[#242A32] bg-[#171B20] hover:border-[#FF6B2C] cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[#EDF0F3] truncate">
                              {r.name}
                            </span>
                            <span className="text-xs font-mono text-[#FF6B2C]">
                              {kw.toFixed(1)} кВт
                            </span>
                          </div>
                          <div className="text-xs text-[#7A8490] mt-1">
                            {ROOM_TYPES[r.type] || r.type} · {r.area} м² · {r.dist} м до щита · {WIRE_WAYS[r.wire]}
                          </div>
                        </div>
                      );
                    })}
                    {!rooms.length && (
                      <div className="col-span-full text-xs text-[#7A8490] py-2">
                        На этаже нет помещений. Нажмите «+ помещение».
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Room Edit Modal */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#171B20] border border-[#2D3540] rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242A32]">
              <h3 className="text-base font-semibold text-[#EDF0F3]">
                {isNewRoom ? 'Новое помещение' : `Помещение: ${editingRoom.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRoom(null)}
                className="text-sm text-[#7A8490] hover:text-white"
              >
                Закрыть
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">Название</label>
                  <input
                    type="text"
                    value={editingRoom.name}
                    onChange={(e) => setEditingRoom({ ...editingRoom, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">Тип</label>
                  <select
                    value={editingRoom.type}
                    onChange={(e) => setEditingRoom({ ...editingRoom, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
                  >
                    {Object.entries(ROOM_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">Прокладка кабеля</label>
                  <select
                    value={editingRoom.wire}
                    onChange={(e) => setEditingRoom({ ...editingRoom, wire: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
                  >
                    {Object.entries(WIRE_WAYS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">Площадь, м²</label>
                  <input
                    type="number"
                    value={editingRoom.area}
                    onChange={(e) => setEditingRoom({ ...editingRoom, area: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">До щита, м</label>
                  <input
                    type="number"
                    value={editingRoom.dist}
                    onChange={(e) => setEditingRoom({ ...editingRoom, dist: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">Влажность</label>
                  <select
                    value={editingRoom.wet}
                    onChange={(e) => setEditingRoom({ ...editingRoom, wet: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm"
                  >
                    <option value={0}>Сухое</option>
                    <option value={1}>Влажное</option>
                    <option value={2}>Мокрое / улица</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#7A8490] mb-1">Коэф. спроса Ku</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.1}
                    max={1}
                    value={editingRoom.ku}
                    onChange={(e) => setEditingRoom({ ...editingRoom, ku: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111418] border border-[#2B323B] text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#CBD2DA] mb-2">
                  Добавить потребители из пресетов
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DEVICE_PRESETS.map((p) => (
                    <button
                      key={p.n}
                      type="button"
                      onClick={() => addPresetToModal(p)}
                      className="px-2.5 py-1 rounded-md bg-[#12161B] hover:border-[#FF6B2C] border border-[#272D35] text-xs text-[#CBD2DA]"
                    >
                      + {p.n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto border border-[#242A32] rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-[#12161B] text-[#7A8490]">
                    <tr>
                      <th className="p-2 text-left">Потребитель</th>
                      <th className="p-2 text-left">кВт</th>
                      <th className="p-2 text-left">Кол-во</th>
                      <th className="p-2 text-left">Фаз</th>
                      <th className="p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {editingRoom.devs.map((d, idx) => (
                      <tr key={idx} className="border-t border-[#20262E]">
                        <td className="p-2">
                          <input
                            type="text"
                            value={d.n}
                            onChange={(e) => updateModalDev(idx, { n: e.target.value })}
                            className="w-full px-2 py-1 rounded bg-[#111418] border border-[#2B323B]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step={0.1}
                            value={d.kw}
                            onChange={(e) => updateModalDev(idx, { kw: Number(e.target.value) })}
                            className="w-20 px-2 py-1 rounded bg-[#111418] border border-[#2B323B] font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min={1}
                            value={d.q}
                            onChange={(e) => updateModalDev(idx, { q: Number(e.target.value) })}
                            className="w-14 px-2 py-1 rounded bg-[#111418] border border-[#2B323B] font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={d.ph}
                            onChange={(e) =>
                              updateModalDev(idx, { ph: Number(e.target.value) as 1 | 3 })
                            }
                            className="px-2 py-1 rounded bg-[#111418] border border-[#2B323B]"
                          >
                            <option value={1}>1ф</option>
                            <option value={3}>3ф</option>
                          </select>
                        </td>
                        <td className="p-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingRoom({
                                ...editingRoom,
                                devs: editingRoom.devs.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-[#FF5A46] hover:underline"
                          >
                            удалить
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#242A32] bg-[#13171C]">
              {!isNewRoom && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteRoom(editingRoom.id);
                    setEditingRoom(null);
                  }}
                  className="mr-auto px-3 py-2 rounded-lg bg-[#FF5A46]/15 text-xs font-semibold text-[#FF5A46]"
                >
                  Удалить помещение
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingRoom(null)}
                className="px-4 py-2 rounded-lg border border-[#2E3640] text-xs font-semibold text-[#CBD2DA]"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveRoom(editingRoom, isNewRoom);
                  setEditingRoom(null);
                }}
                className="px-4 py-2 rounded-lg bg-[#FF6B2C] text-xs font-semibold text-[#111418]"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
