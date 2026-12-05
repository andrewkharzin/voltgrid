import React from 'react';
import { RotateCcw, ShieldCheck, Zap, Power } from 'lucide-react';
import { HardwareOscilloscope } from './HardwareOscilloscope';
import type { ComputedModel, FaultType, SimulationState } from '../types/cad';

interface SimulatorViewProps {
  model: ComputedModel;
  sim: SimulationState;
  selectedTargetCid: string;
  faultLevel: number;
  onSelectTargetCid: (cid: string) => void;
  onSetFaultLevel: (lvl: number) => void;
  onStartFault: (fault: FaultType) => void;
  onTestAllRcds: () => void;
  onResetFaults: () => void;
  onPowerAllOn: () => void;
  onToggleLever: (id: string) => void;
  onResetTrip: (id: string) => void;
  onClearLog: () => void;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  model,
  sim,
  selectedTargetCid,
  faultLevel,
  onSelectTargetCid,
  onSetFaultLevel,
  onStartFault,
  onTestAllRcds,
  onResetFaults,
  onPowerAllOn,
  onToggleLever,
  onResetTrip,
  onClearLog,
}) => {
  const targetCalc =
    model.circ.find((x) => x.c.id === selectedTargetCid) || model.circ[0];
  const Inom = targetCalc ? targetCalc.pr.brk : 16;

  const gaugePct = (val: number, max: number) =>
    Math.max(0, Math.min(100, (val / max) * 100));

  const switchableDevs = model.dev.filter((d) =>
    ['main', 'rcd', 'rcbo', 'mcb', 'relay', 'spd', 'contactor', 'timer'].includes(d.kind)
  );

  return (
    <div className="space-y-6">
      {/* Header & Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#242A32]">
        <div>
          <h2 className="text-xl font-semibold text-[#EDF0F3]">
            Симулятор работы защит и автоматики
          </h2>
          <p className="text-sm text-[#8C96A2] mt-0.5">
            Испытания КЗ, утечки, перегрузки, обрыва нуля и проверка селективности расцепителей
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onTestAllRcds}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4FBF8B]/15 hover:bg-[#4FBF8B]/25 border border-[#2C5844] text-xs font-semibold text-[#4FBF8B] transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Тест всех УЗО / АВДТ
          </button>
          <button
            type="button"
            onClick={onResetFaults}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A2027] hover:border-[#FF6B2C] border border-[#2E3640] text-xs font-semibold text-[#CBD2DA] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Сбросить аварии
          </button>
          <button
            type="button"
            onClick={onPowerAllOn}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF6B2C] hover:bg-[#FF7D45] text-xs font-semibold text-[#111418] transition-colors"
          >
            <Power className="w-4 h-4" />
            Подать напряжение
          </button>
        </div>
      </div>

      {/* Full Hardware Oscilloscope */}
      <HardwareOscilloscope
        model={model}
        sim={sim}
        selectedTargetCid={selectedTargetCid}
        faultLevel={faultLevel}
        onSelectTargetCid={onSelectTargetCid}
        onSetFaultLevel={onSetFaultLevel}
        onStartFault={onStartFault}
        onTestAllRcds={onTestAllRcds}
        onResetFaults={onResetFaults}
      />

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
        {/* Left: Telemetry Gauges & Device Matrix */}
        <div className="space-y-6">
          <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-[#EDF0F3]">
                Параметры измеряемой линии
              </span>
              <span className="text-xs font-mono text-[#9BA4AE]">
                {sim.running
                  ? 'ИСПЫТАНИЕ АКТИВНО'
                  : sim.tripped.size
                  ? 'АВАРИЙНОЕ ОТКЛЮЧЕНИЕ'
                  : 'НОМИНАЛЬНЫЙ РЕЖИМ'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#9BA4AE]">Ток линии</span>
                  <span className="font-mono text-[#EDF0F3]">{sim.I.toFixed(1)} А</span>
                </div>
                <div className="h-2 rounded-full bg-[#101317] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${gaugePct(sim.I, Inom * 4)}%`,
                      backgroundColor: sim.I > Inom * 1.3 ? '#FF5A46' : '#FF6B2C',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#9BA4AE]">Дифференциальный ток</span>
                  <span className="font-mono text-[#EDF0F3]">{Math.round(sim.leak)} мА</span>
                </div>
                <div className="h-2 rounded-full bg-[#101317] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${gaugePct(sim.leak, 150)}%`,
                      backgroundColor: sim.leak >= 30 ? '#FFB020' : '#4FBF8B',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#9BA4AE]">Тепловой запас I/Iн</span>
                  <span className="font-mono text-[#EDF0F3]">{Math.round(sim.heat * 100)}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#101317] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${gaugePct(sim.heat * 100, 120)}%`,
                      backgroundColor: sim.heat >= 1 ? '#FF5A46' : '#FFA05C',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#9BA4AE]">Напряжение на шине</span>
                  <span className="font-mono text-[#EDF0F3]">
                    {Math.round(sim.voltageOverride ?? sim.U)} В
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#101317] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${gaugePct(sim.voltageOverride ?? sim.U, 300)}%`,
                      backgroundColor:
                        (sim.voltageOverride ?? sim.U) > 255 ||
                        (sim.voltageOverride ?? sim.U) < 170
                          ? '#FF5A46'
                          : '#48D1CC',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#EDF0F3]">
                <Zap className="w-4 h-4 text-[#FF6B2C]" />
                Состояние аппаратов
              </span>
              <span className="text-xs font-mono text-[#7A8490]">
                Аварий: {sim.tripped.size}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
              {switchableDevs.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#12161B] border border-[#232931] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-[#EDF0F3] shrink-0">
                      {d.tag}
                    </span>
                    <span className="truncate text-[#9BA4AE]">
                      {d.n.replace(/ · .*/, '')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-[10px] ${
                        d.state === 'tripped'
                          ? 'text-[#FF5A46]'
                          : d.energized
                          ? 'text-[#4FBF8B]'
                          : 'text-[#7A8490]'
                      }`}
                    >
                      {d.state === 'tripped'
                        ? 'АВАРИЯ'
                        : d.energized
                        ? 'ВКЛ'
                        : 'ОТКЛ'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        d.state === 'tripped' ? onResetTrip(d.id) : onToggleLever(d.id)
                      }
                      className="px-2 py-1 rounded bg-[#1B2128] hover:border-[#FF6B2C] border border-[#2E3640] text-[10px] text-[#CBD2DA]"
                    >
                      {d.state === 'tripped' ? 'Взвести' : d.state === 'on' ? 'Откл' : 'Вкл'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Event Log */}
        <div className="bg-[#171B20] border border-[#272D35] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-[#EDF0F3]">Журнал срабатываний</span>
            <button
              type="button"
              onClick={onClearLog}
              className="text-xs text-[#7A8490] hover:text-[#EDF0F3]"
            >
              Очистить
            </button>
          </div>
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
            {!sim.log.length ? (
              <div className="py-8 text-center text-xs text-[#7A8490]">
                Событий пока нет. Нажмите аппаратную кнопку тестирования на осциллографе.
              </div>
            ) : (
              sim.log.map((entry) => (
                <div
                  key={entry.id}
                  className="flex gap-2.5 p-2 rounded-lg bg-[#12161B] border border-[#222830] text-xs"
                >
                  <span className="font-mono text-[#7A8490] shrink-0">{entry.t}</span>
                  <span
                    className={
                      entry.type === 'err'
                        ? 'text-[#FF7563]'
                        : entry.type === 'warn'
                        ? 'text-[#FFB020]'
                        : entry.type === 'ok'
                        ? 'text-[#4FBF8B]'
                        : 'text-[#CBD2DA]'
                    }
                  >
                    {entry.msg}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
