import React from 'react';
import { Download } from 'lucide-react';
import { BRANDS, KIND_META } from '../data/catalog';
import type { ComputedModel, PanelModule, ProjectConfig } from '../types/cad';

interface SchemeViewProps {
  project: ProjectConfig;
  model: ComputedModel;
}

export function buildOneLineSvgString(project: ProjectConfig, model: ComputedModel): string {
  const colW = 92;
  const yBus = 96;
  const yD = 128;
  const yC = 266;

  const gs: { d: PanelModule; ch: PanelModule[] }[] = [];
  model.dev
    .filter((d) => ['spd', 'relay', 'meter'].includes(d.kind))
    .forEach((d) => gs.push({ d, ch: [] }));
  model.groups.forEach((g) =>
    gs.push({
      d: g,
      ch: (g.children || [])
        .map((id) => model.dev.find((x) => x.id === id))
        .filter((x): x is PanelModule => !!x),
    })
  );
  model.dev
    .filter((d) => d.kind === 'rcbo')
    .forEach((d) => gs.push({ d, ch: [] }));

  let x = 160;
  const items = gs.map((g) => {
    const w = Math.max(1, g.ch.length) * colW;
    const item = { ...g, x: x + w / 2, w, x0: x };
    x += w + 18;
    return item;
  });

  const W = Math.max(760, x + 50);
  const H = 410;

  const sym = (d: PanelModule, cx: number, cy: number) => {
    const col = KIND_META[d.kind].c;
    const open = d.state !== 'on';
    let s = `<line x1="${cx}" y1="${cy - 28}" x2="${cx}" y2="${cy}" stroke="currentColor" stroke-width="1.2"/>`;
    if (d.kind === 'mcb' || d.kind === 'main') {
      s += `<line x1="${cx}" y1="${cy}" x2="${cx + (open ? 16 : 9)}" y2="${cy + 20}" stroke="${open ? '#FF5A46' : col}" stroke-width="1.8"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="2" fill="${col}"/>`;
      s += `<line x1="${cx}" y1="${cy + 20}" x2="${cx}" y2="${cy + 34}" stroke="currentColor" stroke-width="1.2"/>`;
    } else {
      s += `<rect x="${cx - 15}" y="${cy}" width="30" height="30" rx="3" fill="none" stroke="${col}" stroke-width="1.6"/>`;
      if (d.ma) {
        s += `<path d="M${cx - 8} ${cy + 22}h16" stroke="${col}" stroke-width="1.4" stroke-dasharray="3 2"/>`;
      }
      s += `<line x1="${cx}" y1="${cy + 30}" x2="${cx}" y2="${cy + 42}" stroke="currentColor" stroke-width="1.2"/>`;
    }
    return (
      s +
      `<text x="${cx}" y="${cy + 56}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" fill="${col}" text-anchor="middle">${d.tag}</text>` +
      `<text x="${cx}" y="${cy + 69}" font-family="Manrope, sans-serif" font-size="9.5" fill="currentColor" text-anchor="middle">${d.r}</text>`
    );
  };

  const head = model.dev[0];
  let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none">`;
  g += `<text x="16" y="26" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="currentColor">ОДНОЛИНЕЙНАЯ СХЕМА (ГОСТ 2.755) · ${project.ph === 3 ? '3ф 400/230 В' : '1ф 230 В'} · ${project.earth}</text>`;
  g += `<text x="16" y="44" font-family="JetBrains Mono, monospace" font-size="10" fill="#8C96A2">${project.name} · Pразр ${project.P} кВт · Iрасч ${model.Iin.toFixed(1)} А · ${(BRANDS[project.brand] || {}).n || ''}</text>`;
  g += `<line x1="28" y1="${yBus}" x2="96" y2="${yBus}" stroke="currentColor" stroke-width="1.6"/><path d="M88 ${yBus - 5}l8 5-8 5z" fill="currentColor"/>`;
  g += `<text x="28" y="${yBus - 10}" font-family="JetBrains Mono, monospace" font-size="9.5" fill="currentColor">Ввод ${model.mainCab} мм²</text>`;
  if (head) g += sym(head, 116, yBus - 14);

  const bx0 = 116;
  const bx1 = items.length ? items[items.length - 1].x + items[items.length - 1].w / 2 : 240;
  const busY = yBus + 34;

  g += `<line x1="${bx0}" y1="${yBus + 20}" x2="${bx0}" y2="${busY}" stroke="currentColor" stroke-width="1.6"/>`;
  g += `<line x1="${bx0}" y1="${busY}" x2="${bx1}" y2="${busY}" stroke="#FF6B2C" stroke-width="2.4"/>`;

  if (project.ph === 3) {
    ['L1', 'L2', 'L3'].forEach((L, i) => {
      g += `<line x1="${bx0}" y1="${busY + 4 + i * 4}" x2="${bx1}" y2="${busY + 4 + i * 4}" stroke="#6FA8FF" stroke-width="0.9" opacity="0.5"/>`;
      g += `<text x="${bx1 + 6}" y="${busY + 8 + i * 4}" font-size="8.5" fill="#8C96A2" font-family="JetBrains Mono, monospace">${L}</text>`;
    });
  }

  for (const it of items) {
    g += `<line x1="${it.x}" y1="${busY}" x2="${it.x}" y2="${yD - 28}" stroke="currentColor" stroke-width="1.2"/>`;
    g += sym(it.d, it.x, yD);
    if (it.ch.length) {
      const cy = yD + 72;
      g += `<line x1="${it.x}" y1="${yD + 42}" x2="${it.x}" y2="${cy}" stroke="currentColor" stroke-width="1.2"/>`;
      g += `<line x1="${it.x0 + colW / 2}" y1="${cy}" x2="${it.x0 + (it.ch.length - 0.5) * colW}" y2="${cy}" stroke="#4FBF8B" stroke-width="1.6"/>`;
      it.ch.forEach((c, i) => {
        const cx = it.x0 + (i + 0.5) * colW;
        g += `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${yC - 28}" stroke="currentColor" stroke-width="1"/>`;
        g += sym(c, cx, yC);
        const ci = model.circ.find((z) => z.c.id === c.cid);
        if (ci) {
          g += `<text x="${cx}" y="${yC + 84}" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#8C96A2" text-anchor="middle">${ci.pr.cab} мм² · ${ci.c.L} м</text>`;
          g += `<text x="${cx}" y="${yC + 96}" font-family="JetBrains Mono, monospace" font-size="8" fill="#8C96A2" text-anchor="middle">${ci.c.assign}</text>`;
        }
      });
    }
  }

  g += '</svg>';
  return g;
}

export const SchemeView: React.FC<SchemeViewProps> = ({ project, model }) => {
  const svgHtml = buildOneLineSvgString(project, model);

  const downloadSvg = () => {
    const clean = svgHtml.replace(/currentColor/g, '#111111');
    const blob = new Blob([clean], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voltgrid-one-line-scheme.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="bg-[#171B20] border border-[#272D35] rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#242A32]">
        <div>
          <h3 className="text-base font-semibold text-[#EDF0F3]">Однолинейная принципиальная схема</h3>
          <p className="text-xs text-[#8C96A2]">
            Синхронизирована с 2D/Isometric монтажом — отключённые и аварийные аппараты показаны разомкнутыми
          </p>
        </div>
        <button
          type="button"
          onClick={downloadSvg}
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E242B] hover:border-[#FF6B2C] border border-[#2E3640] text-xs font-semibold text-[#EDF0F3]"
        >
          <Download className="w-3.5 h-3.5 text-[#FF6B2C]" />
          Скачать SVG
        </button>
      </div>
      <div className="p-5 overflow-x-auto bg-[#0D1014]">
        <div
          className="text-[#CBD2DA] min-w-[740px]"
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      </div>
    </div>
  );
};
