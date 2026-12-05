import React, { useMemo } from 'react';
import { Download, Zap, X } from 'lucide-react';
import { labelCat } from '../data/catalog';
import type { AppState, ComputedModel } from '../types/cad';

interface ProjectConsumersDrawerProps {
  state: AppState;
  model: ComputedModel;
  onSelectBreaker: (devId: string) => void;
  onClose: () => void;
}

export const ProjectConsumersDrawer: React.FC<ProjectConsumersDrawerProps> = ({
  state,
  model,
  onSelectBreaker,
  onClose,
}) => {
  const rows = useMemo(() => {
    const out: {
      floor: string;
      room: string;
      roomId: string;
      name: string;
      qty: number;
      unitKw: number;
      totalKw: number;
      phases: number;
      cat: string;
      breakerTag: string;
      breakerId: string | null;
      cableMark: string;
      energized: boolean;
    }[] = [];

    for (const r of state.rooms) {
      const floor = state.floors.find((f) => f.id === r.fid)?.name || '—';
      for (const d of r.devs) {
        // Match corresponding circuit in room by category & phase, or fallback to any circuit in room
        const matchedCirc =
          model.circ.find(
            (x) =>
              x.c.rid === r.id &&
              x.c.cat === d.cat &&
              x.c.ph === (d.ph === 3 && state.pj.ph === 3 ? 3 : 1)
          ) || model.circ.find((x) => x.c.rid === r.id);

        const dev = matchedCirc
          ? model.dev.find((m) => m.cid === matchedCirc.c.id)
          : null;
        const cabRow = matchedCirc
          ? model.cabJ.find((j) => j.cid === matchedCirc.c.id)
          : null;

        out.push({
          floor,
          room: r.name,
          roomId: r.id,
          name: d.n,
          qty: d.q,
          unitKw: d.kw,
          totalKw: +(d.kw * d.q).toFixed(2),
          phases: d.ph,
          cat: labelCat(d.cat),
          breakerTag: dev?.tag || '—',
          breakerId: dev?.id || null,
          cableMark: cabRow?.mark || '—',
          energized: dev ? dev.energized : false,
        });
      }
    }
    return out;
  }, [state.rooms, state.floors, state.pj.ph, model.circ, model.dev, model.cabJ]);

  const totalUnits = rows.reduce((s, r) => s + r.qty, 0);
  const totalKw = rows.reduce((s, r) => s + r.totalKw, 0);
  const activeKw = rows
    .filter((r) => r.energized)
    .reduce((s, r) => s + r.totalKw, 0);

  const exportCsv = () => {
    const csvRows = [
      [
        'Этаж',
        'Помещение',
        'Потребитель',
        'Категория',
        'Кол-во',
        'P ед. кВт',
        'P сумм. кВт',
        'Фазы',
        'Аппарат в щите',
        'Кабель',
        'Питание',
      ],
      ...rows.map((r) => [
        r.floor,
        r.room,
        r.name,
        r.cat,
        r.qty,
        r.unitKw,
        r.totalKw,
        `${r.phases}ф`,
        r.breakerTag,
        r.cableMark,
        r.energized ? 'Запитан' : 'Обесточен',
      ]),
    ];
    const csv = '\uFEFF' + csvRows.map((x) => x.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voltgrid-consumers.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="rounded-xl bg-[#171B20] border border-[#2A313A] overflow-hidden shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#13171C] border-b border-[#242A32]">
        <div className="flex flex-wrap items-center gap-3">
          <Zap className="w-4 h-4 text-[#FF6B2C]" />
          <h3 className="text-sm font-semibold text-[#EDF0F3]">
            Потребители согласно проекта «{state.pj.name}»
          </h3>
          <span className="text-xs font-mono text-[#8C96A2]">
            {totalUnits} ед. · Установлено {totalKw.toFixed(2)} кВт · Активно {activeKw.toFixed(2)} кВт
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D2229] hover:border-[#FF6B2C] border border-[#2D3540] text-xs font-medium text-[#CBD2DA]"
          >
            <Download className="w-3.5 h-3.5 text-[#FF6B2C]" />
            Экспорт CSV
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#1D2229] hover:bg-[#272D35] border border-[#2D3540] text-[#9BA4AE] hover:text-white"
            title="Скрыть список потребителей"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[320px]">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-[#14181D] text-[#7A8490] uppercase tracking-wider text-[10px] border-b border-[#242A32]">
            <tr>
              <th className="p-2.5 text-left">Этаж</th>
              <th className="p-2.5 text-left">Помещение</th>
              <th className="p-2.5 text-left">Потребитель</th>
              <th className="p-2.5 text-left">Назначение</th>
              <th className="p-2.5 text-right">Кол.</th>
              <th className="p-2.5 text-right">P, кВт</th>
              <th className="p-2.5 text-center">Сеть</th>
              <th className="p-2.5 text-left">Аппарат</th>
              <th className="p-2.5 text-left">Кабель</th>
              <th className="p-2.5 text-right">Статус</th>
            </tr>
          </thead>
          <tbody>
            {!rows.length ? (
              <tr>
                <td colSpan={10} className="p-6 text-center text-[#7A8490]">
                  В проекте пока не добавлены потребители. Настройте помещения во вкладке «Объект».
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr
                  key={`${row.roomId}_${row.name}_${idx}`}
                  onClick={() => {
                    if (row.breakerId) onSelectBreaker(row.breakerId);
                  }}
                  className={`border-t border-[#20262E] transition-colors ${
                    row.breakerId ? 'cursor-pointer hover:bg-[#1D232B]' : ''
                  }`}
                >
                  <td className="p-2.5 text-[#8C96A2]">{row.floor}</td>
                  <td className="p-2.5 text-[#CBD2DA] font-medium">{row.room}</td>
                  <td className="p-2.5 text-[#EDF0F3] font-medium">{row.name}</td>
                  <td className="p-2.5 text-[#8C96A2]">{row.cat}</td>
                  <td className="p-2.5 text-right font-mono text-[#CBD2DA]">{row.qty}</td>
                  <td className="p-2.5 text-right font-mono font-semibold text-[#EDF0F3]">
                    {row.totalKw.toFixed(2)}
                  </td>
                  <td className="p-2.5 text-center font-mono text-[#9BA4AE]">
                    {row.phases}ф
                  </td>
                  <td className="p-2.5 font-mono font-bold text-[#FF6B2C]">
                    {row.breakerTag}
                  </td>
                  <td className="p-2.5 font-mono text-[#9BA4AE]">{row.cableMark}</td>
                  <td className="p-2.5 text-right font-mono">
                    <span
                      className={
                        row.energized ? 'text-[#4FBF8B]' : 'text-[#FF5A46]'
                      }
                    >
                      {row.energized ? 'Запитан' : 'Обесточен'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
