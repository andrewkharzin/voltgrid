import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Power,
  ShieldAlert,
  Trash2,
  Zap,
  Clock,
  Sliders,
  Sticker,
} from 'lucide-react';
import { KIND_META, WIRE_COLORS } from '../data/catalog';
import type { ComputedModel, ComputedWire, PanelModule, PlacedSticker } from '../types/cad';

interface InspectorSidebarProps {
  model: ComputedModel;
  selectedModule: PanelModule | null;
  selectedSticker?: PlacedSticker | null;
  voltageOverride: number | null;
  timerActive: boolean;
  contactorClosed: boolean;
  is3Phase: boolean;
  onToggleLever: (id: string) => void;
  onTestRcd: (id: string) => void;
  onResetTrip: (id: string) => void;
  onMoveModule: (id: string, dir: 'l' | 'r' | 'u' | 'd') => void;
  onDismantleModule: (id: string) => void;
  onDismantleWire: (wire: ComputedWire) => void;
  onUpdateSticker?: (id: string, patch: Partial<PlacedSticker>) => void;
  onDeleteSticker?: (id: string) => void;
  onSetVoltageOverride: (v: number | null) => void;
  onToggleTimer: () => void;
  onToggleContactor: () => void;
  onAutoBalance: () => void;
}

const STICKER_SWATCHES = [
  '#FF6B2C',
  '#4FBF8B',
  '#38BDF8',
  '#FACC15',
  '#FF5A46',
  '#B98CFF',
  '#22C55E',
  '#EDF0F3',
];

export const InspectorSidebar: React.FC<InspectorSidebarProps> = ({
  model,
  selectedModule,
  selectedSticker,
  voltageOverride,
  timerActive,
  contactorClosed,
  is3Phase,
  onToggleLever,
  onTestRcd,
  onResetTrip,
  onMoveModule,
  onDismantleModule,
  onDismantleWire,
  onUpdateSticker,
  onDeleteSticker,
  onSetVoltageOverride,
  onToggleTimer,
  onToggleContactor,
  onAutoBalance,
}) => {
  const attachedWires = selectedModule
    ? model.wires.filter(
        (w) =>
          w.fromDev === selectedModule.id ||
          w.toDev === selectedModule.id ||
          w.net === selectedModule.id
      )
    : [];

  const maxPhase = Math.max(model.load.L1, model.load.L2, model.load.L3, 1);

  return (
    <aside className="flex flex-col gap-4 bg-[#171B20] border border-[#272D35] rounded-xl p-4 h-full overflow-y-auto">
      {/* Selected Sticker Inspector */}
      {selectedSticker && onUpdateSticker && onDeleteSticker && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#FFA05C]">
              <Sticker className="w-3.5 h-3.5" />
              Инспектор стикера
            </span>
            <span className="text-[10px] font-mono text-[#7A8490]">
              {selectedSticker.category === 'brand'
                ? 'БРЕНД'
                : selectedSticker.category === 'consumer'
                ? 'ПОТРЕБИТЕЛЬ'
                : 'СПЕЦЗНАК'}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-[#12161B] border border-[#38424F] space-y-2.5">
            <div>
              <label className="block text-[10px] text-[#7A8490] mb-1">Заголовок стикера</label>
              <input
                type="text"
                value={selectedSticker.title}
                maxLength={24}
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { title: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#181D24] border border-[#2C3440] text-xs text-[#EDF0F3] focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#7A8490] mb-1">Подпись / линия</label>
              <input
                type="text"
                value={selectedSticker.subtitle || ''}
                maxLength={28}
                placeholder="Например: 16А · Группа №2"
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { subtitle: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#181D24] border border-[#2C3440] text-xs text-[#EDF0F3] focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-[#9BA4AE]">Масштаб</span>
                <span className="font-mono text-[#EDF0F3]">
                  {Math.round(selectedSticker.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.6}
                step={0.05}
                value={selectedSticker.scale}
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { scale: Number(e.target.value) })
                }
                className="w-full accent-[#FF6B2C]"
              />
            </div>

            <div>
              <div className="text-[10px] text-[#7A8490] mb-1">Акцентный цвет</div>
              <div className="flex flex-wrap gap-1.5">
                {STICKER_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateSticker(selectedSticker.id, { color: hex })}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      selectedSticker.color === hex
                        ? 'border-white scale-110'
                        : 'border-[#2D3540]'
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateSticker(selectedSticker.id, { onCover: !selectedSticker.onCover })
                }
                className="py-1.5 px-2 rounded bg-[#1A2027] hover:bg-[#242B34] border border-[#2D353F] text-[11px] text-[#CBD2DA]"
              >
                {selectedSticker.onCover ? 'Слой: Пластрон' : 'Слой: Корпус'}
              </button>
              <button
                type="button"
                onClick={() => onDeleteSticker(selectedSticker.id)}
                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#FF5A46]/15 hover:bg-[#FF5A46]/25 border border-[#5B2B25] text-[11px] font-medium text-[#FF5A46]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selected Module Inspector */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A8490]">
            Инспектор аппарата
          </span>
          {selectedModule && (
            <span className="text-[11px] font-mono text-[#FFA05C]">
              {KIND_META[selectedModule.kind].short}
            </span>
          )}
        </div>

        {!selectedModule ? (
          <div className="p-3.5 rounded-lg bg-[#12161B] border border-[#242A32] text-xs text-[#9BA4AE] leading-relaxed">
            Кликните по модулю или стикеру на схеме 2D / Isometric, чтобы управлять тумблером,
            тестировать УЗО, двигать стикеры или демонтировать провода.
          </div>
        ) : (
          <div className="p-3.5 rounded-lg bg-[#12161B] border border-[#282F38] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-[#EDF0F3]">
                  {selectedModule.tag} · {selectedModule.n}
                </div>
                <div className="text-[11px] font-mono text-[#7A8490] mt-0.5">
                  {selectedModule.art} · {selectedModule.r}
                </div>
              </div>
              <span
                className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                  selectedModule.state === 'tripped'
                    ? 'bg-[#FF5A46]/15 text-[#FF5A46]'
                    : selectedModule.energized
                    ? 'bg-[#4FBF8B]/15 text-[#4FBF8B]'
                    : 'bg-[#2A3038] text-[#9BA4AE]'
                }`}
              >
                {selectedModule.state === 'tripped'
                  ? 'АВАРИЯ'
                  : selectedModule.energized
                  ? 'ПОД НАПР.'
                  : 'ОБЕСТОЧЕН'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs pt-2 border-t border-[#222830]">
              <div className="text-[#7A8490]">Габарит</div>
              <div className="text-right font-mono text-[#EDF0F3]">
                {selectedModule.mod} мод. ({selectedModule.poles || '1P'})
              </div>
              <div className="text-[#7A8490]">Ток / мощность</div>
              <div className="text-right font-mono text-[#EDF0F3]">
                {selectedModule.activeLoadAmp} А · {selectedModule.activePowerKw} кВт
              </div>
              <div className="text-[#7A8490]">Цена</div>
              <div className="text-right font-mono text-[#EDF0F3]">
                {selectedModule.price.toLocaleString('ru-RU')} ₽
              </div>
            </div>

            {/* Position controls */}
            <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#222830]">
              <button
                type="button"
                onClick={() => onMoveModule(selectedModule.id, 'l')}
                className="flex items-center justify-center py-1.5 rounded bg-[#1A2027] hover:bg-[#242B34] border border-[#2D353F] text-[#CBD2DA]"
                title="Сдвинуть влево"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMoveModule(selectedModule.id, 'r')}
                className="flex items-center justify-center py-1.5 rounded bg-[#1A2027] hover:bg-[#242B34] border border-[#2D353F] text-[#CBD2DA]"
                title="Сдвинуть вправо"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMoveModule(selectedModule.id, 'u')}
                className="flex items-center justify-center py-1.5 rounded bg-[#1A2027] hover:bg-[#242B34] border border-[#2D353F] text-[#CBD2DA]"
                title="На верхнюю рейку"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMoveModule(selectedModule.id, 'd')}
                className="flex items-center justify-center py-1.5 rounded bg-[#1A2027] hover:bg-[#242B34] border border-[#2D353F] text-[#CBD2DA]"
                title="На нижнюю рейку"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Switching & Dismantle actions */}
            <div className="flex flex-wrap gap-1.5">
              {selectedModule.kind !== 'blank' && (
                <button
                  type="button"
                  onClick={() =>
                    selectedModule.state === 'tripped'
                      ? onResetTrip(selectedModule.id)
                      : onToggleLever(selectedModule.id)
                  }
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded bg-[#1E252D] hover:border-[#FF6B2C] border border-[#303843] text-xs font-medium text-[#EDF0F3] transition-colors"
                >
                  <Power className="w-3.5 h-3.5 text-[#FF6B2C]" />
                  {selectedModule.state === 'tripped'
                    ? 'Взвести'
                    : selectedModule.state === 'on'
                    ? 'Отключить'
                    : 'Включить'}
                </button>
              )}
              {selectedModule.testable && (
                <button
                  type="button"
                  onClick={() => onTestRcd(selectedModule.id)}
                  className="flex items-center justify-center gap-1 py-2 px-2.5 rounded bg-[#4FBF8B]/15 hover:bg-[#4FBF8B]/25 border border-[#2E5E49] text-xs font-medium text-[#4FBF8B] transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Тест T
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismantleModule(selectedModule.id)}
                className="flex items-center justify-center gap-1 py-2 px-2.5 rounded bg-[#FF5A46]/12 hover:bg-[#FF5A46]/25 border border-[#5B2B25] text-xs font-medium text-[#FF5A46] transition-colors"
                title="Демонтировать модуль с DIN-рейки"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Снять
              </button>
            </div>

            {/* Attached Wires List */}
            {attachedWires.length > 0 && (
              <div className="pt-2 border-t border-[#222830]">
                <div className="text-[11px] text-[#7A8490] mb-1.5">
                  Подключённые провода ({attachedWires.length})
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                  {attachedWires.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#161B22] text-[11px]"
                    >
                      <span className="flex items-center gap-1.5 min-w-0 truncate text-[#CBD2DA]">
                        <span
                          className="w-2.5 h-1 rounded-full shrink-0"
                          style={{ backgroundColor: WIRE_COLORS[w.color].hex }}
                        />
                        <span className="truncate">{w.label || w.color}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onDismantleWire(w)}
                        className="text-[#FF5A46] hover:underline shrink-0 text-[10px]"
                      >
                        снять
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Automation Controls */}
      <div className="p-3.5 rounded-lg bg-[#12161B] border border-[#242A32] space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#EDF0F3]">
            <Sliders className="w-3.5 h-3.5 text-[#FF6B2C]" />
            Автоматика щита
          </span>
          <span className="text-[11px] font-mono text-[#7A8490]">LIVE</span>
        </div>

        {/* Voltage Relay Control */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#9BA4AE]">Напряжение сети (РН)</span>
            <span
              className={`font-mono font-semibold ${
                (voltageOverride ?? 230) > 255 || (voltageOverride ?? 230) < 170
                  ? 'text-[#FF5A46]'
                  : 'text-[#48D1CC]'
              }`}
            >
              {voltageOverride ?? 230} В
            </span>
          </div>
          <input
            type="range"
            min={150}
            max={280}
            step={2}
            value={voltageOverride ?? 230}
            onChange={(e) => onSetVoltageOverride(Number(e.target.value))}
            className="w-full accent-[#FF6B2C]"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#7A8490] mt-0.5">
            <button
              type="button"
              onClick={() => onSetVoltageOverride(158)}
              className="hover:text-[#FF5A46]"
            >
              158 В (просадка)
            </button>
            <button
              type="button"
              onClick={() => onSetVoltageOverride(null)}
              className="hover:text-[#4FBF8B]"
            >
              230 В норма
            </button>
            <button
              type="button"
              onClick={() => onSetVoltageOverride(268)}
              className="hover:text-[#FF5A46]"
            >
              268 В (скачок)
            </button>
          </div>
        </div>

        {/* Astro-Timer & Contactor Toggles */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleTimer}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium border transition-colors ${
              timerActive
                ? 'bg-[#8EA8FF]/15 border-[#4B63A8] text-[#B4C6FF]'
                : 'bg-[#171C22] border-[#272E37] text-[#7A8490]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Таймер: {timerActive ? 'ВКЛ' : 'ВЫКЛ'}
          </button>
          <button
            type="button"
            onClick={onToggleContactor}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium border transition-colors ${
              contactorClosed
                ? 'bg-[#FF6B2C]/15 border-[#8A4424] text-[#FFA05C]'
                : 'bg-[#171C22] border-[#272E37] text-[#7A8490]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            КМ1: {contactorClosed ? 'ЗАМКН' : 'РАЗОМ'}
          </button>
        </div>
      </div>

      {/* Phase Balance */}
      <div className="p-3.5 rounded-lg bg-[#12161B] border border-[#242A32] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#EDF0F3]">Нагрузка по фазам</span>
          {is3Phase && (
            <button
              type="button"
              onClick={onAutoBalance}
              className="text-[11px] text-[#FF6B2C] hover:underline"
            >
              Баланс ({model.imb}%)
            </button>
          )}
        </div>
        {(['L1', 'L2', 'L3'] as const).map((ph) => (
          <div key={ph} className="grid grid-cols-[26px_1fr_54px] items-center gap-2 text-xs">
            <span className="font-mono text-[#9BA4AE]">{ph}</span>
            <div className="h-2 rounded-full bg-[#1C2128] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${(model.load[ph] / maxPhase) * 100}%`,
                  backgroundColor: WIRE_COLORS[ph].hex,
                }}
              />
            </div>
            <span className="text-right font-mono text-[#EDF0F3]">
              {model.load[ph].toFixed(1)} кВт
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
};
