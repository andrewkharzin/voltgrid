import React from 'react';
import { AlertTriangle, CheckCircle2, Download, XCircle } from 'lucide-react';
import { BRANDS } from '../data/catalog';
import type { ComputedModel, ProjectConfig } from '../types/cad';

interface CablesBomViewProps {
  project: ProjectConfig;
  model: ComputedModel;
  onUpdateCabRes: (res: number) => void;
}

export const CablesBomView: React.FC<CablesBomViewProps> = ({
  project,
  model,
  onUpdateCabRes,
}) => {
  const money = (n: number) => `${Math.round(n).toLocaleString('ru-RU')} ₽`;

  const downloadBomCsv = () => {
    const rows = [
      ['№', 'Артикул', 'Наименование', 'Кол-во', 'Цена', 'Сумма'],
      ...model.bom.map((b, i) => [i + 1, b.art, b.n, b.q, b.price, b.q * b.price]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voltgrid-bom.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Crosscheck Summary */}
      <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-[#EDF0F3]">Инженерный Crosscheck</h3>
          <span className="text-xs font-mono text-[#8C96A2]">
            {model.ck.filter((c) => c.s === 'err').length} ошибок ·{' '}
            {model.ck.filter((c) => c.s === 'warn').length} предупреждений
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {model.ck.map((c, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs ${
                c.s === 'err'
                  ? 'bg-[#FF5A46]/10 border-[#5B2B25] text-[#FFC2BA]'
                  : c.s === 'warn'
                  ? 'bg-[#FFB020]/10 border-[#5A451E] text-[#FFE0A3]'
                  : 'bg-[#4FBF8B]/10 border-[#284E3E] text-[#BCEAD5]'
              }`}
            >
              {c.s === 'err' ? (
                <XCircle className="w-4 h-4 text-[#FF5A46] shrink-0 mt-0.5" />
              ) : c.s === 'warn' ? (
                <AlertTriangle className="w-4 h-4 text-[#FFB020] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#4FBF8B] shrink-0 mt-0.5" />
              )}
              <span>{c.t}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Cable Journal */}
      <div className="bg-[#171B20] border border-[#272D35] rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#242A32]">
          <div>
            <h3 className="text-base font-semibold text-[#EDF0F3]">Кабельный журнал</h3>
            <p className="text-xs text-[#8C96A2]">
              Всего кабеля: {model.cableTotal} м · Запас {project.cabRes}% · Стоимость {money(model.cableCost)}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#8C96A2]">Запас, %:</span>
            <input
              type="number"
              min={0}
              max={50}
              step={5}
              value={project.cabRes}
              onChange={(e) => onUpdateCabRes(Number(e.target.value))}
              className="w-16 px-2 py-1 rounded bg-[#111418] border border-[#2B323B] font-mono text-[#EDF0F3]"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#13171C] text-[#7A8490] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3 text-left">Линия</th>
                <th className="p-3 text-left">Помещение</th>
                <th className="p-3 text-left">Марка</th>
                <th className="p-3 text-right">Расчёт L</th>
                <th className="p-3 text-right">С запасом</th>
                <th className="p-3 text-left">Прокладка</th>
                <th className="p-3 text-right">ΔU</th>
                <th className="p-3 text-right">Сумма</th>
              </tr>
            </thead>
            <tbody>
              {model.cabJ.map((j) => (
                <tr key={j.cid} className="border-t border-[#20262E] hover:bg-[#1A1F26]">
                  <td className="p-2.5 font-mono font-semibold text-[#FF6B2C]">{j.tag}</td>
                  <td className="p-2.5 text-[#CBD2DA]">{j.room}</td>
                  <td className="p-2.5 font-mono text-[#EDF0F3]">{j.mark}</td>
                  <td className="p-2.5 text-right font-mono">{j.L} м</td>
                  <td className="p-2.5 text-right font-mono font-semibold">{j.len} м</td>
                  <td className="p-2.5 text-[#9BA4AE]">{j.pipe}</td>
                  <td className="p-2.5 text-right font-mono">{j.du}%</td>
                  <td className="p-2.5 text-right font-mono">{money(j.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* BOM + Cost Estimate */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242A32]">
            <div>
              <h3 className="text-base font-semibold text-[#EDF0F3]">Спецификация щита (BOM)</h3>
              <p className="text-xs text-[#8C96A2]">
                Производитель: {(BRANDS[project.brand] || {}).n} · {model.bom.length} позиций
              </p>
            </div>
            <button
              type="button"
              onClick={downloadBomCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E242B] hover:border-[#FF6B2C] border border-[#2E3640] text-xs font-medium text-[#EDF0F3]"
            >
              <Download className="w-3.5 h-3.5 text-[#FF6B2C]" />
              CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#13171C] text-[#7A8490] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-2.5 text-left">№</th>
                  <th className="p-2.5 text-left">Артикул</th>
                  <th className="p-2.5 text-left">Наименование</th>
                  <th className="p-2.5 text-right">Кол.</th>
                  <th className="p-2.5 text-right">Цена</th>
                  <th className="p-2.5 text-right">Сумма</th>
                </tr>
              </thead>
              <tbody>
                {model.bom.map((b, i) => (
                  <tr key={b.art + i} className="border-t border-[#20262E]">
                    <td className="p-2.5 font-mono text-[#7A8490]">{i + 1}</td>
                    <td className="p-2.5 font-mono text-[11px] text-[#9BA4AE]">{b.art}</td>
                    <td className="p-2.5 text-[#EDF0F3]">{b.n}</td>
                    <td className="p-2.5 text-right font-mono">{b.q}</td>
                    <td className="p-2.5 text-right font-mono">{money(b.price)}</td>
                    <td className="p-2.5 text-right font-mono font-semibold">
                      {money(b.q * b.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#EDF0F3]">Сводная смета</h3>
          <div className="space-y-2.5 text-sm">
            {[
              ['Оборудование и корпус щита', model.bomTotal],
              [`Кабельная продукция (${model.cableTotal} м)`, model.cableCost],
              ['Электромонтажные работы', model.work],
              ['Пусконаладка и протоколы', model.commission],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="flex items-center justify-between py-2 border-b border-[#222830]"
              >
                <span className="text-[#9BA4AE]">{label}</span>
                <span className="font-mono text-[#EDF0F3]">{money(Number(val))}</span>
              </div>
            ))}
          </div>
          <div className="flex items-baseline justify-between pt-2">
            <span className="text-xs uppercase tracking-wider text-[#7A8490]">Итого по проекту</span>
            <span className="text-2xl font-mono font-semibold text-[#FF6B2C]">
              {money(model.grand)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
