import React, { useState } from 'react';
import {
  Plus,
  RotateCcw,
  Scissors,
  Cable,
  MousePointer,
  Sticker,
  Cpu,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  KIND_META,
  PALETTE_ITEMS,
  STICKER_ICON_OPTIONS,
  STICKER_TEMPLATES,
  WIRE_COLORS,
} from '../data/catalog';
import { StickerSvgContent } from './StickerSvg';
import type {
  EditorTool,
  StickerCategory,
  StickerIconId,
  StickerTemplate,
  WireNetColor,
} from '../types/cad';

interface PaletteSidebarProps {
  tool: EditorTool;
  wireColor: WireNetColor;
  wireSec: number;
  hiddenAutoCount: number;
  customStickers: StickerTemplate[];
  onSetTool: (tool: EditorTool) => void;
  onSetWireColor: (c: WireNetColor) => void;
  onSetWireSec: (s: number) => void;
  onRestoreAutoWires: () => void;
  onQuickAddModule: (palIdx: number) => void;
  onAddSticker: (tpl: StickerTemplate) => void;
  onCreateCustomSticker: (tpl: Omit<StickerTemplate, 'id'>) => void;
  onDeleteCustomSticker: (id: string) => void;
  onAutoApplyStickers: () => void;
}

export const PaletteSidebar: React.FC<PaletteSidebarProps> = ({
  tool,
  wireColor,
  wireSec,
  hiddenAutoCount,
  customStickers,
  onSetTool,
  onSetWireColor,
  onSetWireSec,
  onRestoreAutoWires,
  onQuickAddModule,
  onAddSticker,
  onCreateCustomSticker,
  onDeleteCustomSticker,
  onAutoApplyStickers,
}) => {
  const [sidebarTab, setSidebarTab] = useState<'devices' | 'stickers'>('devices');
  const [stickerCat, setStickerCat] = useState<'all' | StickerCategory>('all');
  const [showCreator, setShowCreator] = useState(false);

  // Custom Sticker Builder State
  const [cCat, setCCat] = useState<StickerCategory>('consumer');
  const [cTitle, setCTitle] = useState('');
  const [cSub, setCSub] = useState('');
  const [cIcon, setCIcon] = useState<StickerIconId>('lamp');
  const [cColor, setCColor] = useState('#FF6B2C');

  const allStickers = [...customStickers, ...STICKER_TEMPLATES].filter(
    (s) => stickerCat === 'all' || s.category === stickerCat
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    onCreateCustomSticker({
      category: cCat,
      title: cTitle.trim(),
      subtitle: cSub.trim() || undefined,
      icon: cIcon,
      color: cColor,
      bg: '#161B22',
      shape: cCat === 'brand' ? 'badge' : cCat === 'special' ? 'hazard' : 'plaque',
      custom: true,
    });
    setCTitle('');
    setCSub('');
    setShowCreator(false);
  };

  return (
    <aside className="flex flex-col gap-3.5 bg-[#171B20] border border-[#272D35] rounded-xl p-3.5 h-full overflow-y-auto">
      {/* Tool Selector */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A8490] mb-1.5">
          Инструмент редактора
        </div>
        <div className="grid grid-cols-3 gap-1.5 bg-[#101317] p-1 rounded-lg border border-[#242A32]">
          <button
            type="button"
            onClick={() => onSetTool('select')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tool === 'select'
                ? 'bg-[#FF6B2C] text-[#111418] font-semibold'
                : 'text-[#B4BCC5] hover:text-white'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
            Выбор
          </button>
          <button
            type="button"
            onClick={() => onSetTool('wire')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tool === 'wire'
                ? 'bg-[#FF6B2C] text-[#111418] font-semibold'
                : 'text-[#B4BCC5] hover:text-white'
            }`}
          >
            <Cable className="w-3.5 h-3.5" />
            Провод
          </button>
          <button
            type="button"
            onClick={() => onSetTool('unwire')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tool === 'unwire'
                ? 'bg-[#FF5A46] text-white font-semibold'
                : 'text-[#B4BCC5] hover:text-white'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            Снять
          </button>
        </div>
      </div>

      {/* Wire Tool Options */}
      {tool === 'wire' && (
        <div className="p-3 rounded-lg bg-[#12161B] border border-[#2A313A] space-y-2.5">
          <div className="text-xs font-medium text-[#EDF0F3]">
            Кликните клемму A, затем клемму B на схеме
          </div>
          <div>
            <div className="text-[11px] text-[#7A8490] mb-1">Жила / цвет провода</div>
            <div className="grid grid-cols-4 gap-1">
              {(['L1', 'L2', 'L3', 'N', 'PE', 'BUS', 'CTRL'] as WireNetColor[]).map(
                (k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onSetWireColor(k)}
                    className={`flex items-center gap-1 px-1.5 py-1 rounded text-[10.5px] font-mono border transition-colors ${
                      wireColor === k
                        ? 'border-[#FF6B2C] bg-[#222831] text-white'
                        : 'border-[#272D35] bg-[#161A20] text-[#9BA4AE]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: WIRE_COLORS[k].hex }}
                    />
                    {k}
                  </button>
                )
              )}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#7A8490] mb-1">Сечение, мм²</div>
            <div className="flex gap-1">
              {[1.5, 2.5, 4, 6, 10].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSetWireSec(s)}
                  className={`flex-1 py-1 rounded text-[10.5px] font-mono border transition-colors ${
                    wireSec === s
                      ? 'border-[#FF6B2C] bg-[#FF6B2C]/15 text-[#FFA05C]'
                      : 'border-[#272D35] bg-[#161A20] text-[#9BA4AE]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {hiddenAutoCount > 0 && (
        <button
          type="button"
          onClick={onRestoreAutoWires}
          className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-[#323A44] bg-[#13171C] hover:border-[#FF6B2C] text-xs text-[#CBD2DA] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#FF6B2C]" />
          Восстановить снятые ({hiddenAutoCount})
        </button>
      )}

      {/* Devices vs Stickers Palette Switch */}
      <div className="grid grid-cols-2 gap-1 bg-[#101317] p-1 rounded-lg border border-[#242A32]">
        <button
          type="button"
          onClick={() => setSidebarTab('devices')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
            sidebarTab === 'devices'
              ? 'bg-[#222831] text-[#EDF0F3]'
              : 'text-[#8C96A2] hover:text-white'
          }`}
        >
          <Cpu className="w-3.5 h-3.5 text-[#6FA8FF]" />
          Аппараты
        </button>
        <button
          type="button"
          onClick={() => setSidebarTab('stickers')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
            sidebarTab === 'stickers'
              ? 'bg-[#222831] text-[#EDF0F3]'
              : 'text-[#8C96A2] hover:text-white'
          }`}
        >
          <Sticker className="w-3.5 h-3.5 text-[#FF6B2C]" />
          Стикеры
        </button>
      </div>

      {/* TAB 1: DIN Devices */}
      {sidebarTab === 'devices' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A8490]">
              Аппараты DIN 35
            </span>
            <span className="text-[11px] text-[#7A8490]">клик или drag</span>
          </div>
          <div className="space-y-1.5 overflow-y-auto pr-1">
            {PALETTE_ITEMS.map((item, idx) => {
              const meta = KIND_META[item.kind];
              return (
                <div
                  key={item.kind + item.n}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-palette', String(idx));
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => onQuickAddModule(idx)}
                  className="group flex items-center gap-2.5 p-2 rounded-lg border border-[#252B33] bg-[#13171C] hover:border-[#FF6B2C] hover:bg-[#1B2027] cursor-grab active:cursor-grabbing transition-colors"
                >
                  <span
                    className="w-1.5 h-7 rounded-sm shrink-0"
                    style={{ backgroundColor: meta.c }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#EDF0F3] truncate">
                      {item.n}
                    </div>
                    <div className="text-[11px] font-mono text-[#7A8490]">
                      {item.mod} мод · {item.r}
                    </div>
                  </div>
                  <Plus className="w-3.5 h-3.5 text-[#7A8490] group-hover:text-[#FF6B2C] shrink-0" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Stickers (Brands, Consumers, Special, Custom) */}
      {sidebarTab === 'stickers' && (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5">
          {/* Quick Actions: Create Custom + Auto-label */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setShowCreator((v) => !v)}
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#FF6B2C]/15 hover:bg-[#FF6B2C]/25 border border-[#6E3921] text-[11px] font-semibold text-[#FFA05C]"
            >
              <Plus className="w-3.5 h-3.5" />
              Свой стикер
            </button>
            <button
              type="button"
              onClick={onAutoApplyStickers}
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#1C2229] hover:border-[#FF6B2C] border border-[#2D3540] text-[11px] font-medium text-[#CBD2DA]"
              title="Автоматически разместить логотип бренда и стикеры групп"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FF6B2C]" />
              Авто-метки
            </button>
          </div>

          {/* Custom Sticker Creator Form */}
          {showCreator && (
            <form
              onSubmit={handleCreate}
              className="p-2.5 rounded-lg bg-[#12161B] border border-[#323A45] space-y-2"
            >
              <div className="text-[11px] font-semibold text-[#EDF0F3]">
                Создать собственный стикер
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['consumer', 'Потреб.'],
                    ['brand', 'Бренд'],
                    ['special', 'Спец.'],
                  ] as [StickerCategory, string][]
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCCat(k)}
                    className={`py-1 rounded text-[10.5px] border ${
                      cCat === k
                        ? 'bg-[#FF6B2C] border-[#FF6B2C] text-[#111418] font-semibold'
                        : 'bg-[#171C22] border-[#28303A] text-[#9BA4AE]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Текст (напр. Сауна 6 кВт)"
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#0E1115] border border-[#2B323B] text-xs text-[#EDF0F3]"
              />
              <input
                type="text"
                placeholder="Подпись (необязательно)"
                value={cSub}
                onChange={(e) => setCSub(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#0E1115] border border-[#2B323B] text-xs text-[#EDF0F3]"
              />
              <div>
                <div className="text-[10px] text-[#7A8490] mb-1">Иконка</div>
                <div className="grid grid-cols-4 gap-1 max-h-24 overflow-y-auto">
                  {STICKER_ICON_OPTIONS.map((ic) => (
                    <button
                      key={ic.id}
                      type="button"
                      onClick={() => setCIcon(ic.id)}
                      className={`py-1 px-1 rounded text-[10px] border truncate ${
                        cIcon === ic.id
                          ? 'border-[#FF6B2C] bg-[#FF6B2C]/15 text-[#FFA05C]'
                          : 'border-[#262D36] bg-[#161B21] text-[#8C96A2]'
                      }`}
                    >
                      {ic.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#7A8490]">Цвет:</span>
                {['#FF6B2C', '#4FBF8B', '#6FA8FF', '#FACC15', '#FF5A46', '#B98CFF'].map(
                  (col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setCColor(col)}
                      className={`w-4 h-4 rounded-full border ${
                        cColor === col ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  )
                )}
              </div>
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-[#FF6B2C] text-xs font-semibold text-[#111418]"
              >
                Добавить и наклеить
              </button>
            </form>
          )}

          {/* Category Filter */}
          <div className="grid grid-cols-4 gap-1 bg-[#101317] p-1 rounded-lg border border-[#242A32]">
            {(
              [
                ['all', 'Все'],
                ['brand', 'Бренды'],
                ['consumer', 'Потр.'],
                ['special', 'Спец.'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStickerCat(k)}
                className={`py-1 rounded text-[10.5px] font-medium transition-colors ${
                  stickerCat === k
                    ? 'bg-[#252D37] text-white'
                    : 'text-[#7A8490] hover:text-[#CBD2DA]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Sticker List */}
          <div className="space-y-1.5 overflow-y-auto pr-1">
            {allStickers.map((tpl) => (
              <div
                key={tpl.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-sticker', JSON.stringify(tpl));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => onAddSticker(tpl)}
                className="group flex items-center justify-between gap-2 p-2 rounded-lg border border-[#252B33] bg-[#13171C] hover:border-[#FF6B2C] hover:bg-[#1B2027] cursor-grab active:cursor-grabbing transition-colors"
              >
                <svg width={104} height={32} viewBox="0 0 120 44" className="shrink-0 overflow-visible">
                  <g transform={tpl.shape === 'round' ? 'translate(32,0) scale(0.88)' : 'translate(0,4)'}>
                    <StickerSvgContent sticker={tpl} />
                  </g>
                </svg>
                <div className="flex items-center gap-1 shrink-0">
                  {tpl.custom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomSticker(tpl.id);
                      }}
                      className="p-1 text-[#7A8490] hover:text-[#FF5A46]"
                      title="Удалить свой стикер"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <Plus className="w-3.5 h-3.5 text-[#7A8490] group-hover:text-[#FF6B2C]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
