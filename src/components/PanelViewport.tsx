import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { KIND_META, WIRE_COLORS } from '../data/catalog';
import { StickerSvgContent } from './StickerSvg';
import type {
  ComputedModel,
  ComputedWire,
  EditorTool,
  PanelModule,
  PlacedSticker,
  StickerTemplate,
  ViewportMode,
  WireNetColor,
} from '../types/cad';

interface PanelViewportProps {
  model: ComputedModel;
  rails: string[][];
  railCapacity: number;
  ipRating: string;
  brandName: string;
  viewMode: ViewportMode;
  tool: EditorTool;
  wireColor: WireNetColor;
  showWires: boolean;
  showFlow: boolean;
  showCover: boolean;
  wireFilter: 'all' | 'power' | 'out' | 'bus';
  wireThickness: number;
  selectedId: string | null;
  placedStickers: PlacedSticker[];
  selectedStickerId: string | null;
  voltageBus: number;
  energyKwh: number;
  timerActive: boolean;
  contactorClosed: boolean;
  surgeDamaged: boolean;
  installingIds: Set<string>;
  dismantlingIds: Set<string>;
  dismantlingWireIds: Set<string>;
  assemblyStep: number | null; // null = show all, number = progressive assembly index
  wireAnimProgress: number | null; // null = show all
  onSelectModule: (id: string | null) => void;
  onSelectSticker: (id: string | null) => void;
  onMoveSticker: (id: string, x: number, y: number) => void;
  onDropSticker: (tpl: StickerTemplate, x: number, y: number) => void;
  onDeleteSticker: (id: string) => void;
  onToggleLever: (id: string) => void;
  onTestRcd: (id: string) => void;
  onResetTrip: (id: string) => void;
  onMoveToRail: (devId: string, railIdx: number, insertIdx: number) => void;
  onDropPalette: (palIdx: number, railIdx: number, insertIdx: number) => void;
  onConnectWire: (fromDev: string, fromPin: string, toDev: string, toPin: string) => void;
  onDismantleWire: (wire: ComputedWire) => void;
  onDismantleModule: (id: string) => void;
}

interface PinTarget {
  devId: string;
  pinId: string;
  label: string;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

const MOD_W = 28; // world units per 1 DIN module (17.5mm)
const MOD_H = 92; // world units height of DIN device
const RAIL_GAP_Y = 148; // vertical spacing between DIN rails
const PAD_X = 68;
const PAD_Y = 66;

export const PanelViewport: React.FC<PanelViewportProps> = ({
  model,
  rails,
  railCapacity,
  ipRating,
  brandName,
  viewMode,
  tool,
  wireColor,
  showWires,
  showFlow,
  showCover,
  wireFilter,
  wireThickness,
  selectedId,
  placedStickers,
  selectedStickerId,
  voltageBus,
  energyKwh,
  timerActive,
  contactorClosed,
  surgeDamaged,
  installingIds,
  dismantlingIds,
  dismantlingWireIds,
  assemblyStep,
  wireAnimProgress,
  onSelectModule,
  onSelectSticker,
  onMoveSticker,
  onDropSticker,
  onDeleteSticker,
  onToggleLever,
  onTestRcd,
  onResetTrip,
  onMoveToRail,
  onDropPalette,
  onConnectWire,
  onDismantleWire,
  onDismantleModule,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pendingPin, setPendingPin] = useState<PinTarget | null>(null);
  const [hoveredWireId, setHoveredWireId] = useState<string | null>(null);
  const [dragOverRail, setDragOverRail] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [dragSticker, setDragSticker] = useState<{
    id: string;
    startSvgX: number;
    startSvgY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const byId = useMemo(() => {
    const map = new Map<string, PanelModule>();
    model.dev.forEach((d) => map.set(d.id, d));
    return map;
  }, [model.dev]);

  // Synchronize effective rails list (ensure all model devices are placed)
  const effectiveRails = useMemo(() => {
    const ids = new Set(model.dev.map((d) => d.id));
    const res = rails.map((r) => r.filter((id) => ids.has(id)));
    const placed = new Set(res.flat());
    for (const d of model.dev) {
      if (placed.has(d.id)) continue;
      let target = res.find(
        (rr) =>
          rr.reduce((s, id) => s + (byId.get(id)?.mod || 0), 0) + d.mod <=
          railCapacity
      );
      if (!target) {
        target = [];
        res.push(target);
      }
      target.push(d.id);
      placed.add(d.id);
    }
    if (!res.length) res.push([]);
    return res;
  }, [model.dev, rails, railCapacity, byId]);

  const cabWorldW = Math.max(railCapacity * MOD_W + PAD_X * 2, 620);
  const cabWorldH = Math.max(effectiveRails.length * RAIL_GAP_Y + PAD_Y * 2 + 48, 380);

  // Projection: 2D Orthographic vs Half-3D Cabinet Isometric
  const project = useMemo(() => {
    if (viewMode === '2d') {
      return (x: number, y: number, _z = 0) => ({ x, y });
    }
    // Half-3D Cabinet Isometric:
    // +X = right and slightly down along rail
    // +Y = straight down along cabinet wall
    // +Z = protruding out toward viewer (down-left)
    const ox = 84;
    const oy = 24;
    return (x: number, y: number, z = 0) => ({
      x: ox + x * 0.92 - z * 0.54,
      y: oy + x * 0.19 + y * 0.95 + z * 0.28,
    });
  }, [viewMode]);

  const ptsStr = (pts: Point3D[]) =>
    pts
      .map((p) => {
        const s = project(p.x, p.y, p.z);
        return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
      })
      .join(' ');

  // Compute world positions for every placed module and its terminal pins
  const layout = useMemo(() => {
    const mods: {
      dev: PanelModule;
      railIdx: number;
      orderIdx: number;
      x: number;
      y: number;
      w: number;
      h: number;
      globalIndex: number;
    }[] = [];
    const pinMap = new Map<string, Point3D>();

    let gIdx = 0;
    effectiveRails.forEach((rail, rIdx) => {
      let curX = PAD_X;
      const y = PAD_Y + rIdx * RAIL_GAP_Y;
      rail.forEach((id, oIdx) => {
        const d = byId.get(id);
        if (!d) return;
        const w = d.mod * MOD_W - 3;
        mods.push({
          dev: d,
          railIdx: rIdx,
          orderIdx: oIdx,
          x: curX,
          y,
          w,
          h: MOD_H,
          globalIndex: gIdx++,
        });
        // Register top & bottom pins
        const pinCount = Math.max(1, Math.min(4, d.mod));
        for (let p = 0; p < pinCount; p++) {
          const px = curX + ((p + 0.5) / pinCount) * w;
          pinMap.set(`${d.id}:t${p}`, { x: px, y: y + 4, z: 22 });
          pinMap.set(`${d.id}:b${p}`, { x: px, y: y + MOD_H - 4, z: 22 });
        }
        // Fallback center pins
        pinMap.set(`${d.id}:t0`, { x: curX + w * 0.35, y: y + 4, z: 22 });
        pinMap.set(`${d.id}:b0`, { x: curX + w * 0.35, y: y + MOD_H - 4, z: 22 });
        if (pinCount === 1) {
          pinMap.set(`${d.id}:b1`, { x: curX + w * 0.7, y: y + MOD_H - 4, z: 22 });
        }
        curX += d.mod * MOD_W;
      });
    });

    // N and PE Busbars along bottom of cabinet
    const busY = cabWorldH - 46;
    const busNStartX = PAD_X + 24;
    const busPEStartX = PAD_X + cabWorldW * 0.48;
    for (let i = 0; i < 16; i++) {
      pinMap.set(`busN:n${i}`, { x: busNStartX + i * 16, y: busY, z: 16 });
      pinMap.set(`busPE:pe${i}`, { x: busPEStartX + i * 16, y: busY, z: 16 });
    }

    return { mods, pinMap, busY, busNStartX, busPEStartX };
  }, [effectiveRails, byId, cabWorldW, cabWorldH]);

  const hotSet = useMemo(() => {
    if (!selectedId) return null;
    const d = byId.get(selectedId);
    if (!d) return null;
    const s = new Set<string>(['feed', d.id]);
    if (d.kind === 'rcd') {
      (d.children || []).forEach((c) => s.add(c));
    } else if (d.parent) {
      s.add(d.parent);
      const p = byId.get(d.parent);
      p?.children?.forEach((c) => s.add(c));
    }
    return s;
  }, [selectedId, byId]);

  // Build wire paths in world coordinates and project to 2D/Isometric SVG
  const renderedWires = useMemo(() => {
    if (!showWires) return [];
    const filtered =
      wireFilter === 'all'
        ? model.wires
        : model.wires.filter((w) => w.type === wireFilter);

    return filtered
      .map((w, idx) => {
        let pFrom = layout.pinMap.get(`${w.fromDev}:${w.fromPin}`);
        let pTo = layout.pinMap.get(`${w.toDev}:${w.toPin}`);

        // Special mapping for auto outgoing & bus wires
        if (w.toDev === 'out') {
          const devPin = layout.pinMap.get(`${w.fromDev}:b0`);
          if (w.fromDev === 'busPE') {
            const x = layout.busPEStartX + (idx % 10) * 16;
            pFrom = { x, y: layout.busY, z: 16 };
            pTo = { x, y: cabWorldH + 14, z: 8 };
          } else if (devPin) {
            pFrom = devPin;
            pTo = { x: devPin.x - 10 + (idx % 3) * 8, y: cabWorldH + 14, z: 8 };
          }
        } else if (w.toDev === 'busN') {
          const devPin = layout.pinMap.get(`${w.fromDev}:b1`) || layout.pinMap.get(`${w.fromDev}:b0`);
          if (devPin) {
            pFrom = devPin;
            pTo = {
              x: layout.busNStartX + ((idx * 3) % 12) * 16,
              y: layout.busY,
              z: 16,
            };
          }
        }

        if (!pFrom || !pTo) return null;

        // Route orthogonal / stepped 3D path around DIN rails
        const zLayer =
          w.color === 'N'
            ? 24
            : w.color === 'PE'
            ? 14
            : w.color === 'BUS'
            ? 32
            : w.color === 'CTRL'
            ? 36
            : 28 + (idx % 3) * 2;
        const laneOffset = 14 + (idx % 5) * 5;
        const pts: Point3D[] = [];

        if (w.color === 'BUS' && Math.abs(pFrom.y - pTo.y) < 30 && w.fromDev !== 'main') {
          // Comb busbar top channel
          const combY = pTo.y - 10;
          pts.push(
            pFrom,
            { x: pFrom.x, y: pFrom.y + 10, z: zLayer },
            { x: pFrom.x - 12, y: pFrom.y + 10, z: zLayer },
            { x: pFrom.x - 12, y: combY, z: zLayer },
            { x: pTo.x, y: combY, z: zLayer },
            pTo
          );
        } else if (Math.abs(pFrom.y - pTo.y) < 25) {
          // Same rail hop
          const yMid = pFrom.y + (w.fromPin.startsWith('b') ? laneOffset : -laneOffset);
          pts.push(
            pFrom,
            { x: pFrom.x, y: pFrom.y, z: zLayer },
            { x: pFrom.x, y: yMid, z: zLayer },
            { x: pTo.x, y: yMid, z: zLayer },
            { x: pTo.x, y: pTo.y, z: zLayer },
            pTo
          );
        } else {
          // Cross-rail or down-to-bus routing using side cable duct
          const ductX =
            pFrom.x < cabWorldW / 2 ? 32 + (idx % 4) * 5 : cabWorldW - 32 - (idx % 4) * 5;
          const yOut = pFrom.y + (w.fromPin.startsWith('b') ? 14 : -14);
          const yIn = pTo.y + (w.toPin.startsWith('t') ? -14 : 14);
          pts.push(
            pFrom,
            { x: pFrom.x, y: pFrom.y, z: zLayer },
            { x: pFrom.x, y: yOut, z: zLayer },
            { x: ductX, y: yOut, z: zLayer },
            { x: ductX, y: yIn, z: zLayer },
            { x: pTo.x, y: yIn, z: zLayer },
            { x: pTo.x, y: pTo.y, z: zLayer },
            pTo
          );
        }

        const projected = pts.map((pt) => project(pt.x, pt.y, pt.z));
        const d = projected
          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(' ');

        return {
          wire: w,
          idx,
          d,
          pStart: projected[0],
          pEnd: projected[projected.length - 1],
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x);
  }, [
    showWires,
    wireFilter,
    model.wires,
    layout,
    cabWorldW,
    cabWorldH,
    project,
  ]);

  const svgViewW = viewMode === 'iso' ? cabWorldW + 170 : cabWorldW + 40;
  const svgViewH = viewMode === 'iso' ? cabWorldH + 175 : cabWorldH + 54;

  const handlePinClick = (devId: string, pinId: string, label: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tool !== 'wire') return;
    if (!pendingPin) {
      setPendingPin({ devId, pinId, label });
      return;
    }
    if (pendingPin.devId === devId && pendingPin.pinId === pinId) {
      setPendingPin(null);
      return;
    }
    onConnectWire(pendingPin.devId, pendingPin.pinId, devId, pinId);
    setPendingPin(null);
  };

  // Drag-and-drop handlers on SVG rail hit zones
  const handleRailDrop = (e: React.DragEvent, railIdx: number) => {
    e.preventDefault();
    setDragOverRail(null);
    const palRaw = e.dataTransfer.getData('application/x-palette');
    const devId = e.dataTransfer.getData('application/x-module');
    const railMods = layout.mods.filter((m) => m.railIdx === railIdx);
    const insertIdx = railMods.length;
    if (palRaw) {
      onDropPalette(Number(palRaw), railIdx, insertIdx);
    } else if (devId) {
      onMoveToRail(devId, railIdx, insertIdx);
    }
  };

  // Render an individual DIN module in either 2D or 2.5D Isometric
  const renderModule = (item: (typeof layout.mods)[number]) => {
    const { dev, x, y, w, h, globalIndex } = item;
    if (assemblyStep !== null && globalIndex >= assemblyStep) {
      return null;
    }
    const isInstalling = installingIds.has(dev.id);
    const isDismantling = dismantlingIds.has(dev.id);
    const isSelected = selectedId === dev.id;
    const isFaded = !!hotSet && !hotSet.has(dev.id);
    const meta = KIND_META[dev.kind];
    const isOn = dev.state === 'on';
    const isTrip = dev.state === 'tripped';

    // Extrusion depths in world Z units
    const Z_BODY = viewMode === 'iso' ? 24 : 0;
    const Z_NOSE = viewMode === 'iso' ? 42 : 0;
    const noseY1 = y + 22;
    const noseY2 = y + h - 22;

    // Front face corner in projected coordinates (using Z_BODY or Z_NOSE)
    const frontTopLeft = project(x, y, Z_BODY);
    const noseTopLeft = project(x, noseY1, Z_NOSE);
    const noseBotRight = project(x + w, noseY2, Z_NOSE);

    // Skew matrix for text & controls sitting on the front face in isometric mode
    const faceTransform =
      viewMode === 'iso'
        ? `matrix(0.92, 0.19, 0, 0.95, ${noseTopLeft.x.toFixed(1)}, ${noseTopLeft.y.toFixed(1)})`
        : `translate(${x}, ${noseY1})`;
    const bodyFaceTransform =
      viewMode === 'iso'
        ? `matrix(0.92, 0.19, 0, 0.95, ${frontTopLeft.x.toFixed(1)}, ${frontTopLeft.y.toFixed(1)})`
        : `translate(${x}, ${y})`;

    // Lever position in Z
    const leverZ = isOn ? Z_NOSE + 10 : Z_NOSE + 6;
    const leverY = isOn ? noseY1 + 14 : noseY2 - 14;
    const leverTop = isOn ? leverY - 7 : leverY - 3;
    const leverBot = isOn ? leverY + 3 : leverY + 7;

    const animInitial = isInstalling
      ? { opacity: 0, x: -24, y: -32 }
      : { opacity: 1, x: 0, y: 0 };
    const animTarget = isDismantling
      ? { opacity: 0, x: -32, y: -36 }
      : { opacity: isFaded ? 0.28 : 1, x: 0, y: 0 };

    const pinCount = Math.max(1, Math.min(4, dev.mod));
    const uShow = voltageBus;

    return (
      <motion.g
        key={dev.id}
        initial={animInitial}
        animate={animTarget}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        style={{ cursor: tool === 'unwire' ? 'not-allowed' : 'pointer' }}
        onClick={(e) => {
          e.stopPropagation();
          if (tool === 'wire') return;
          onSelectModule(isSelected ? null : dev.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (dev.kind !== 'blank') onToggleLever(dev.id);
        }}
      >
        {/* Shadow onto DIN rail */}
        {viewMode === 'iso' && (
          <polygon
            points={ptsStr([
              { x: x + 2, y: y + 3, z: 2 },
              { x: x + w + 3, y: y + 3, z: 2 },
              { x: x + w + 3, y: y + h + 3, z: 2 },
              { x: x + 2, y: y + h + 3, z: 2 },
            ])}
            fill="rgba(0,0,0,0.48)"
          />
        )}

        {/* 3D Isometric Extruded Body Faces */}
        {viewMode === 'iso' && (
          <>
            {/* Top face of main body */}
            <polygon
              points={ptsStr([
                { x, y, z: 0 },
                { x: x + w, y, z: 0 },
                { x: x + w, y, z: Z_BODY },
                { x, y, z: Z_BODY },
              ])}
              fill="#353D47"
              stroke="#191D23"
              strokeWidth={0.8}
            />
            {/* Right side face of main body */}
            <polygon
              points={ptsStr([
                { x: x + w, y, z: 0 },
                { x: x + w, y: y + h, z: 0 },
                { x: x + w, y: y + h, z: Z_BODY },
                { x: x + w, y, z: Z_BODY },
              ])}
              fill="#1E2329"
              stroke="#14181C"
              strokeWidth={0.8}
            />
            {/* Bottom face of stepped nose */}
            <polygon
              points={ptsStr([
                { x, y: noseY2, z: Z_BODY },
                { x: x + w, y: noseY2, z: Z_BODY },
                { x: x + w, y: noseY2, z: Z_NOSE },
                { x, y: noseY2, z: Z_NOSE },
              ])}
              fill="#22272E"
              stroke="#14181C"
              strokeWidth={0.7}
            />
            {/* Top face of stepped nose */}
            <polygon
              points={ptsStr([
                { x, y: noseY1, z: Z_BODY },
                { x: x + w, y: noseY1, z: Z_BODY },
                { x: x + w, y: noseY1, z: Z_NOSE },
                { x, y: noseY1, z: Z_NOSE },
              ])}
              fill="#46505C"
              stroke="#1D2228"
              strokeWidth={0.7}
            />
            {/* Right side face of stepped nose */}
            <polygon
              points={ptsStr([
                { x: x + w, y: noseY1, z: Z_BODY },
                { x: x + w, y: noseY2, z: Z_BODY },
                { x: x + w, y: noseY2, z: Z_NOSE },
                { x: x + w, y: noseY1, z: Z_NOSE },
              ])}
              fill="#282E36"
              stroke="#14181C"
              strokeWidth={0.7}
            />
          </>
        )}

        {/* Base Body Front Face (top/bottom terminal shoulders) */}
        <g transform={bodyFaceTransform}>
          <rect
            x={0}
            y={0}
            width={w}
            height={h}
            rx={3}
            fill={dev.kind === 'blank' ? '#20252B' : '#262C33'}
            stroke={
              isSelected
                ? '#FF6B2C'
                : isTrip
                ? '#FF5A46'
                : '#3E4752'
            }
            strokeWidth={isSelected || isTrip ? 1.8 : 1}
          />

          {/* Top Color Strip */}
          <rect x={1} y={1} width={w - 2} height={3.5} rx={1.5} fill={meta.c} />

          {/* Top & Bottom Terminal Screw Wells */}
          {dev.kind !== 'blank' &&
            Array.from({ length: pinCount }).map((_, p) => {
              const px = ((p + 0.5) / pinCount) * w;
              const topActive =
                pendingPin?.devId === dev.id && pendingPin?.pinId === `t${p}`;
              const botActive =
                pendingPin?.devId === dev.id && pendingPin?.pinId === `b${p}`;
              return (
                <g key={p}>
                  <circle
                    cx={px}
                    cy={11}
                    r={tool === 'wire' ? 5.2 : 4.2}
                    fill="#111418"
                    stroke={topActive ? '#FF6B2C' : '#555F6B'}
                    strokeWidth={topActive ? 2 : 1}
                    className={tool === 'wire' ? 'cursor-crosshair' : ''}
                    onClick={(e) =>
                      handlePinClick(dev.id, `t${p}`, `${dev.tag} верх #${p + 1}`, e)
                    }
                  />
                  {/* Brass screw slot */}
                  <line
                    x1={px - 2.3}
                    y1={11}
                    x2={px + 2.3}
                    y2={11}
                    stroke="#C89B54"
                    strokeWidth={1.3}
                    pointerEvents="none"
                  />

                  <circle
                    cx={px}
                    cy={h - 11}
                    r={tool === 'wire' ? 5.2 : 4.2}
                    fill="#111418"
                    stroke={botActive ? '#FF6B2C' : '#555F6B'}
                    strokeWidth={botActive ? 2 : 1}
                    className={tool === 'wire' ? 'cursor-crosshair' : ''}
                    onClick={(e) =>
                      handlePinClick(dev.id, `b${p}`, `${dev.tag} низ #${p + 1}`, e)
                    }
                  />
                  <line
                    x1={px - 2.3}
                    y1={h - 11}
                    x2={px + 2.3}
                    y2={h - 11}
                    stroke="#C89B54"
                    strokeWidth={1.3}
                    pointerEvents="none"
                  />
                </g>
              );
            })}
        </g>

        {/* Stepped Front Nose Face (contains labels, displays, LEDs, levers) */}
        <g transform={faceTransform}>
          <rect
            x={0}
            y={0}
            width={w}
            height={noseY2 - noseY1}
            rx={2}
            fill={dev.kind === 'blank' ? '#252B33' : '#2F3741'}
            stroke={isSelected ? '#FF6B2C' : '#454F5B'}
            strokeWidth={isSelected ? 1.4 : 0.8}
          />

          {/* Device Tag */}
          <text
            x={w / 2}
            y={10}
            textAnchor="middle"
            fill="#EDF0F3"
            fontSize={w < 30 ? 7.5 : 8.8}
            fontWeight={700}
            fontFamily="JetBrains Mono, monospace"
          >
            {dev.tag}
          </text>

          {/* Status LED */}
          {dev.kind !== 'blank' && dev.kind !== 'lamp' && (
            <circle
              cx={5}
              cy={7}
              r={2.4}
              fill={
                isTrip
                  ? '#FF5A46'
                  : dev.energized
                  ? '#4FBF8B'
                  : '#3C444D'
              }
              className={isTrip ? 'animate-led-blink' : ''}
            />
          )}

          {/* Special Control Elements by Device Kind */}
          {dev.kind === 'relay' && (
            <g>
              <rect x={3} y={14} width={w - 6} height={18} rx={2} fill="#0D1014" stroke="#48D1CC" strokeWidth={0.7} />
              <text
                x={w / 2}
                y={26}
                textAnchor="middle"
                fill={
                  !dev.energized
                    ? '#4A525C'
                    : uShow > 255 || uShow < 170
                    ? '#FF5A46'
                    : '#48D1CC'
                }
                fontSize={9.5}
                fontWeight={700}
                fontFamily="JetBrains Mono, monospace"
              >
                {dev.energized ? `${Math.round(uShow)}V` : 'OFF'}
              </text>
            </g>
          )}

          {dev.kind === 'meter' && (
            <g>
              <rect x={5} y={13} width={w - 10} height={22} rx={2} fill="#14221B" stroke="#3B5B4A" strokeWidth={0.8} />
              <text
                x={w - 8}
                y={23}
                textAnchor="end"
                fill={dev.energized ? '#6DF2A8' : '#3A5344'}
                fontSize={8.5}
                fontWeight={700}
                fontFamily="JetBrains Mono, monospace"
              >
                {dev.energized ? `${dev.activePowerKw.toFixed(1)}kW` : '0.0kW'}
              </text>
              <text
                x={w - 8}
                y={32}
                textAnchor="end"
                fill={dev.energized ? '#A6F7CB' : '#3A5344'}
                fontSize={7}
                fontFamily="JetBrains Mono, monospace"
              >
                {energyKwh.toFixed(1)} kWh
              </text>
            </g>
          )}

          {dev.kind === 'lamp' && (
            <g>
              {(['L1', 'L2', 'L3'] as const).map((ph, idx) => {
                const live = model.phaseLive[ph];
                const lCol = idx === 0 ? '#FF5A46' : idx === 1 ? '#FFB020' : '#E2E8F0';
                return (
                  <g key={ph}>
                    <circle
                      cx={w / 2}
                      cy={16 + idx * 10}
                      r={3.5}
                      fill={live ? lCol : '#1B2026'}
                      stroke="#47505B"
                      strokeWidth={0.8}
                    />
                    {live && (
                      <circle
                        cx={w / 2}
                        cy={16 + idx * 10}
                        r={5.2}
                        fill={lCol}
                        opacity={0.26}
                      />
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {dev.kind === 'timer' && (
            <g>
              <rect x={4} y={13} width={w - 8} height={17} rx={2} fill="#10151C" stroke="#8EA8FF" strokeWidth={0.7} />
              <text
                x={w / 2}
                y={24}
                textAnchor="middle"
                fill={dev.energized && timerActive ? '#8EA8FF' : '#55606E'}
                fontSize={8}
                fontWeight={700}
                fontFamily="JetBrains Mono, monospace"
              >
                {dev.energized ? (timerActive ? 'CH1:ON' : 'CH1:0') : '---'}
              </text>
            </g>
          )}

          {dev.kind === 'contactor' && (
            <g>
              <rect x={6} y={15} width={w - 12} height={13} rx={2} fill="#14181D" stroke="#4D5763" strokeWidth={0.7} />
              <rect
                x={8}
                y={17}
                width={w - 16}
                height={9}
                rx={1}
                fill={dev.energized && contactorClosed ? '#FF6B2C' : '#313842'}
              />
              <text
                x={w / 2}
                y={24}
                textAnchor="middle"
                fill="#111418"
                fontSize={6.8}
                fontWeight={700}
                fontFamily="JetBrains Mono, monospace"
              >
                {dev.energized && contactorClosed ? 'I' : '0'}
              </text>
            </g>
          )}

          {dev.kind === 'spd' && (
            <g>
              {[0, 1, 2, 3].slice(0, dev.mod).map((cIdx) => {
                const cx = ((cIdx + 0.5) / dev.mod) * w;
                return (
                  <rect
                    key={cIdx}
                    x={cx - 4.5}
                    y={16}
                    width={9}
                    height={12}
                    rx={1.5}
                    fill={surgeDamaged ? '#FF5A46' : '#4FBF8B'}
                    stroke="#111418"
                    strokeWidth={0.7}
                  />
                );
              })}
            </g>
          )}

          {/* TEST button for RCD / RCBO */}
          {dev.testable && (
            <g
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onTestRcd(dev.id);
              }}
            >
              <rect
                x={w - 14}
                y={3.5}
                width={11}
                height={9}
                rx={1.5}
                fill="#FFB020"
                stroke="#14171C"
                strokeWidth={0.6}
              />
              <text
                x={w - 8.5}
                y={10}
                textAnchor="middle"
                fill="#111418"
                fontSize={6.8}
                fontWeight={800}
              >
                T
              </text>
            </g>
          )}

          {/* Rating caption at bottom of nose */}
          <text
            x={w / 2}
            y={noseY2 - noseY1 - 4}
            textAnchor="middle"
            fill="#9BA4AE"
            fontSize={w < 30 ? 6.5 : 7.5}
            fontFamily="JetBrains Mono, monospace"
          >
            {dev.r.slice(0, 9)}
          </text>
        </g>

        {/* 3D Interactive Toggle Lever for breakers / switches / RCDs */}
        {['main', 'mcb', 'rcd', 'rcbo', 'switch'].includes(dev.kind) && (
          <g
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              if (isTrip) onResetTrip(dev.id);
              else onToggleLever(dev.id);
            }}
          >
            {viewMode === 'iso' ? (
              <>
                <polygon
                  points={ptsStr([
                    { x: x + 4, y: leverTop, z: Z_NOSE },
                    { x: x + w - 4, y: leverTop, z: Z_NOSE },
                    { x: x + w - 4, y: leverTop, z: leverZ },
                    { x: x + 4, y: leverTop, z: leverZ },
                  ])}
                  fill={isTrip ? '#FF7563' : isOn ? meta.c : '#55606E'}
                  stroke="#111418"
                  strokeWidth={0.7}
                />
                <polygon
                  points={ptsStr([
                    { x: x + 4, y: leverTop, z: leverZ },
                    { x: x + w - 4, y: leverTop, z: leverZ },
                    { x: x + w - 4, y: leverBot, z: leverZ },
                    { x: x + 4, y: leverBot, z: leverZ },
                  ])}
                  fill={isTrip ? '#E04634' : isOn ? '#FF874D' : '#3A424B'}
                  stroke="#111418"
                  strokeWidth={0.7}
                />
                <polygon
                  points={ptsStr([
                    { x: x + w - 4, y: leverTop, z: Z_NOSE },
                    { x: x + w - 4, y: leverBot, z: Z_NOSE },
                    { x: x + w - 4, y: leverBot, z: leverZ },
                    { x: x + w - 4, y: leverTop, z: leverZ },
                  ])}
                  fill="#1E2329"
                  stroke="#111418"
                  strokeWidth={0.6}
                />
              </>
            ) : (
              <g transform={`translate(${x}, ${noseY1})`}>
                <rect
                  x={4}
                  y={isOn ? 15 : 27}
                  width={w - 8}
                  height={9}
                  rx={2}
                  fill={isTrip ? '#FF5A46' : isOn ? meta.c : '#46505C'}
                  stroke="#111418"
                  strokeWidth={0.8}
                />
                <text
                  x={w / 2}
                  y={isOn ? 21.5 : 33.5}
                  textAnchor="middle"
                  fill="#111418"
                  fontSize={6.5}
                  fontWeight={800}
                >
                  {isTrip ? 'TRIP' : isOn ? 'ON' : 'OFF'}
                </text>
              </g>
            )}
          </g>
        )}

        {/* Active Snap / Dismantle Ring */}
        {(isInstalling || isDismantling) && (
          <polygon
            points={ptsStr([
              { x: x - 3, y: y - 3, z: Z_NOSE + 2 },
              { x: x + w + 3, y: y - 3, z: Z_NOSE + 2 },
              { x: x + w + 3, y: y + h + 3, z: Z_NOSE + 2 },
              { x: x - 3, y: y + h + 3, z: Z_NOSE + 2 },
            ])}
            fill="none"
            stroke={isDismantling ? '#FF5A46' : '#FF6B2C'}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}

        {/* Quick Dismantle button on selected module corner */}
        {isSelected && !isDismantling && (
          <g
            transform={`translate(${noseBotRight.x - 6}, ${noseTopLeft.y - 10})`}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onDismantleModule(dev.id);
            }}
          >
            <circle cx={0} cy={0} r={8.5} fill="#251718" stroke="#FF5A46" strokeWidth={1.2} />
            <path d="M-3 -3 L3 3 M3 -3 L-3 3" stroke="#FF5A46" strokeWidth={1.6} strokeLinecap="round" />
          </g>
        )}
      </motion.g>
    );
  };

  return (
    <div className="relative flex flex-col h-full bg-[#0E1115] rounded-xl border border-[#272D35] overflow-hidden select-none">
      {/* Viewport Overlay Toolbar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#222830] bg-[#14181D]">
        <div className="flex items-center gap-3 text-xs text-[#9BA4AE]">
          <span className="font-medium text-[#EDF0F3]">
            {viewMode === 'iso' ? 'Half-3D Изометрия' : '2D Орто-план'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{brandName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">
            {model.cabMod} мод. ({ipRating})
          </span>
          {pendingPin && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#FF6B2C] font-medium">
                Соединение от {pendingPin.label} → выберите целевую клемму
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
            className="px-2 py-1 text-xs font-mono bg-[#1C2128] hover:bg-[#252C35] border border-[#2E353F] rounded text-[#CBD2DA]"
            title="Уменьшить"
          >
            −
          </button>
          <span className="text-xs font-mono text-[#9BA4AE] w-11 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
            className="px-2 py-1 text-xs font-mono bg-[#1C2128] hover:bg-[#252C35] border border-[#2E353F] rounded text-[#CBD2DA]"
            title="Увеличить"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2.5 py-1 text-xs bg-[#1C2128] hover:bg-[#252C35] border border-[#2E353F] rounded text-[#CBD2DA]"
          >
            1:1
          </button>
        </div>
      </div>

      {/* Main Scrollable CAD Canvas */}
      <div
        className="flex-1 overflow-auto cad-blueprint-bg p-4 flex items-start justify-center"
        onClick={() => {
          setPendingPin(null);
          onSelectModule(null);
          onSelectSticker(null);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-sticker')) {
            e.preventDefault();
          }
        }}
        onDrop={(e) => {
          const stickerRaw = e.dataTransfer.getData('application/x-sticker');
          if (!stickerRaw || !svgRef.current) return;
          e.preventDefault();
          try {
            const tpl: StickerTemplate = JSON.parse(stickerRaw);
            const rect = svgRef.current.getBoundingClientRect();
            const svgX = (e.clientX - rect.left) / zoom;
            const svgY = (e.clientY - rect.top) / zoom;
            const z = showCover ? 52.5 : 43;
            const wx =
              viewMode === 'iso'
                ? (svgX - 84 + z * 0.54) / 0.92
                : svgX;
            const wy =
              viewMode === 'iso'
                ? (svgY - 24 - wx * 0.19 - z * 0.28) / 0.95
                : svgY;
            onDropSticker(
              tpl,
              Math.max(6, Math.min(cabWorldW - 90, Math.round(wx - 45))),
              Math.max(4, Math.min(cabWorldH - 34, Math.round(wy - 14)))
            );
          } catch {
            // ignore bad drop payload
          }
        }}
        onPointerMove={(e) => {
          if (!dragSticker || !svgRef.current) return;
          const rect = svgRef.current.getBoundingClientRect();
          const curSvgX = (e.clientX - rect.left) / zoom;
          const curSvgY = (e.clientY - rect.top) / zoom;
          const dxSvg = curSvgX - dragSticker.startSvgX;
          const dySvg = curSvgY - dragSticker.startSvgY;
          const dxWorld = viewMode === 'iso' ? dxSvg / 0.92 : dxSvg;
          const dyWorld =
            viewMode === 'iso'
              ? (dySvg - dxWorld * 0.19) / 0.95
              : dySvg;
          onMoveSticker(
            dragSticker.id,
            Math.max(4, Math.min(cabWorldW - 60, Math.round(dragSticker.origX + dxWorld))),
            Math.max(4, Math.min(cabWorldH - 32, Math.round(dragSticker.origY + dyWorld)))
          );
        }}
        onPointerUp={() => {
          if (dragSticker) setDragSticker(null);
        }}
      >
        <svg
          ref={svgRef}
          width={svgViewW * zoom}
          height={svgViewH * zoom}
          viewBox={`0 0 ${svgViewW} ${svgViewH}`}
          className="overflow-visible transition-[width,height] duration-150"
        >
          <defs>
            <linearGradient id="cabBack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B2026" />
              <stop offset="100%" stopColor="#12161B" />
            </linearGradient>
            <linearGradient id="dinSteel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5C6672" />
              <stop offset="50%" stopColor="#3B434D" />
              <stop offset="100%" stopColor="#262C33" />
            </linearGradient>
            <filter id="wireGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* 1. Isometric 3D Enclosure Box */}
          <g>
            {viewMode === 'iso' && (
              <>
                {/* Left outer side wall */}
                <polygon
                  points={ptsStr([
                    { x: 0, y: 0, z: 0 },
                    { x: 0, y: cabWorldH, z: 0 },
                    { x: 0, y: cabWorldH, z: 54 },
                    { x: 0, y: 0, z: 54 },
                  ])}
                  fill="#15191E"
                  stroke="#2B323B"
                  strokeWidth={1.2}
                />
                {/* Top outer wall */}
                <polygon
                  points={ptsStr([
                    { x: 0, y: 0, z: 0 },
                    { x: cabWorldW, y: 0, z: 0 },
                    { x: cabWorldW, y: 0, z: 54 },
                    { x: 0, y: 0, z: 54 },
                  ])}
                  fill="#232931"
                  stroke="#313944"
                  strokeWidth={1.2}
                />
                {/* Right inner wall */}
                <polygon
                  points={ptsStr([
                    { x: cabWorldW, y: 0, z: 0 },
                    { x: cabWorldW, y: cabWorldH, z: 0 },
                    { x: cabWorldW, y: cabWorldH, z: 54 },
                    { x: cabWorldW, y: 0, z: 54 },
                  ])}
                  fill="#181C22"
                  stroke="#2D3540"
                  strokeWidth={1.2}
                />
              </>
            )}

            {/* Cabinet Backplate */}
            <polygon
              points={ptsStr([
                { x: 0, y: 0, z: 0 },
                { x: cabWorldW, y: 0, z: 0 },
                { x: cabWorldW, y: cabWorldH, z: 0 },
                { x: 0, y: cabWorldH, z: 0 },
              ])}
              fill="url(#cabBack)"
              stroke="#323A45"
              strokeWidth={1.4}
            />

            {/* Side Perforated Cable Channels */}
            {[20, cabWorldW - 36].map((cx, ci) => (
              <polygon
                key={ci}
                points={ptsStr([
                  { x: cx, y: 24, z: 2 },
                  { x: cx + 16, y: 24, z: 2 },
                  { x: cx + 16, y: cabWorldH - 24, z: 2 },
                  { x: cx, y: cabWorldH - 24, z: 2 },
                ])}
                fill="#101317"
                stroke="#252B33"
                strokeWidth={0.9}
              />
            ))}
          </g>

          {/* 2. Galvanized Steel DIN-35 Rails + Drop Zones */}
          {effectiveRails.map((_rail, rIdx) => {
            const ry = PAD_Y + rIdx * RAIL_GAP_Y + 26;
            const rLen = railCapacity * MOD_W + 16;
            const isOver = dragOverRail === rIdx;
            return (
              <g
                key={rIdx}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverRail(rIdx);
                }}
                onDragLeave={() => setDragOverRail(null)}
                onDrop={(e) => handleRailDrop(e, rIdx)}
              >
                {/* Invisible generous drop-zone */}
                <polygon
                  points={ptsStr([
                    { x: PAD_X - 10, y: ry - 32, z: 0 },
                    { x: PAD_X + rLen, y: ry - 32, z: 0 },
                    { x: PAD_X + rLen, y: ry + 72, z: 0 },
                    { x: PAD_X - 10, y: ry + 72, z: 0 },
                  ])}
                  fill={isOver ? 'rgba(255,107,44,0.08)' : 'transparent'}
                  stroke={isOver ? '#FF6B2C' : 'none'}
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                {/* DIN rail upper lip */}
                <polygon
                  points={ptsStr([
                    { x: PAD_X - 12, y: ry, z: 1 },
                    { x: PAD_X + rLen, y: ry, z: 1 },
                    { x: PAD_X + rLen, y: ry + 38, z: 1 },
                    { x: PAD_X - 12, y: ry + 38, z: 1 },
                  ])}
                  fill="url(#dinSteel)"
                  stroke="#5B6572"
                  strokeWidth={0.9}
                />
                {viewMode === 'iso' && (
                  <polygon
                    points={ptsStr([
                      { x: PAD_X - 12, y: ry + 6, z: 1 },
                      { x: PAD_X + rLen, y: ry + 6, z: 1 },
                      { x: PAD_X + rLen, y: ry + 6, z: 7 },
                      { x: PAD_X - 12, y: ry + 6, z: 7 },
                    ])}
                    fill="#677280"
                    stroke="#38404A"
                    strokeWidth={0.7}
                  />
                )}
                {/* Rail Label */}
                {(() => {
                  const pt = project(PAD_X - 6, ry - 34, 2);
                  return (
                    <text
                      x={pt.x}
                      y={pt.y}
                      fill="#7A8490"
                      fontSize={9}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      DIN {rIdx + 1} · {railCapacity}M
                    </text>
                  );
                })()}
              </g>
            );
          })}

          {/* 3. Brass N & PE Distribution Terminal Blocks */}
          <g>
            {/* N-Bus (Blue) */}
            <polygon
              points={ptsStr([
                { x: layout.busNStartX - 10, y: layout.busY - 8, z: 6 },
                { x: layout.busNStartX + 260, y: layout.busY - 8, z: 6 },
                { x: layout.busNStartX + 260, y: layout.busY + 12, z: 6 },
                { x: layout.busNStartX - 10, y: layout.busY + 12, z: 6 },
              ])}
              fill="#1E3A5F"
              stroke="#3B82F6"
              strokeWidth={1}
            />
            {Array.from({ length: 14 }).map((_, i) => {
              const p = project(layout.busNStartX + i * 16, layout.busY, 16);
              const active =
                pendingPin?.devId === 'busN' && pendingPin?.pinId === `n${i}`;
              return (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={tool === 'wire' ? 4.2 : 2.8}
                  fill="#D4A656"
                  stroke={active ? '#FF6B2C' : '#111418'}
                  strokeWidth={active ? 2 : 0.8}
                  className={tool === 'wire' ? 'cursor-crosshair' : ''}
                  onClick={(e) =>
                    handlePinClick('busN', `n${i}`, `Шина N #${i + 1}`, e)
                  }
                />
              );
            })}
            {(() => {
              const p = project(layout.busNStartX - 8, layout.busY + 24, 6);
              return (
                <text x={p.x} y={p.y} fill="#60A5FA" fontSize={9.5} fontWeight={700} fontFamily="JetBrains Mono, monospace">
                  ШИНА N (НОЛЬ)
                </text>
              );
            })()}

            {/* PE-Bus (Green/Yellow) */}
            <polygon
              points={ptsStr([
                { x: layout.busPEStartX - 10, y: layout.busY - 8, z: 6 },
                { x: layout.busPEStartX + 260, y: layout.busY - 8, z: 6 },
                { x: layout.busPEStartX + 260, y: layout.busY + 12, z: 6 },
                { x: layout.busPEStartX - 10, y: layout.busY + 12, z: 6 },
              ])}
              fill="#2B421B"
              stroke="#9ACD32"
              strokeWidth={1}
            />
            {Array.from({ length: 14 }).map((_, i) => {
              const p = project(layout.busPEStartX + i * 16, layout.busY, 16);
              const active =
                pendingPin?.devId === 'busPE' && pendingPin?.pinId === `pe${i}`;
              return (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={tool === 'wire' ? 4.2 : 2.8}
                  fill="#D4A656"
                  stroke={active ? '#FF6B2C' : '#111418'}
                  strokeWidth={active ? 2 : 0.8}
                  className={tool === 'wire' ? 'cursor-crosshair' : ''}
                  onClick={(e) =>
                    handlePinClick('busPE', `pe${i}`, `Шина PE #${i + 1}`, e)
                  }
                />
              );
            })}
            {(() => {
              const p = project(layout.busPEStartX - 8, layout.busY + 24, 6);
              return (
                <text x={p.x} y={p.y} fill="#A3E635" fontSize={9.5} fontWeight={700} fontFamily="JetBrains Mono, monospace">
                  ШИНА PE (ЗАЗЕМЛЕНИЕ)
                </text>
              );
            })()}
          </g>

          {/* 4. Modular DIN Devices */}
          {layout.mods.map(renderModule)}

          {/* 5. Internal & Outgoing Wires with Installation / Dismantle / Current Animations */}
          {renderedWires.map(({ wire, idx, d, pStart, pEnd }) => {
            if (wireAnimProgress !== null && idx >= wireAnimProgress) {
              return null;
            }
            const col = WIRE_COLORS[wire.color]?.hex || '#FF6B2C';
            const isHot = hotSet ? hotSet.has(wire.net) || hotSet.has(wire.fromDev) || hotSet.has(wire.toDev) : false;
            const isDim = !!hotSet && !isHot;
            const isDismantling = dismantlingWireIds.has(wire.id);
            const isHovered = hoveredWireId === wire.id;
            const strokeW =
              wireThickness * (wire.type === 'bus' ? 1.25 : 1) +
              (isHovered || isHot ? 1.2 : 0);

            return (
              <g
                key={wire.id}
                opacity={isDim ? 0.16 : 1}
                style={{
                  cursor: tool === 'unwire' ? 'pointer' : 'default',
                }}
                onMouseEnter={() => setHoveredWireId(wire.id)}
                onMouseLeave={() => setHoveredWireId(null)}
                onClick={(e) => {
                  if (tool !== 'unwire') return;
                  e.stopPropagation();
                  onDismantleWire(wire);
                }}
              >
                {/* Invisible hit path for easy clicking in unwire mode */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={12}
                />

                {/* Base Copper/Insulated Conductor with Draw-In & Retract Animation */}
                <motion.path
                  d={d}
                  fill="none"
                  stroke={isDismantling ? '#FF5A46' : col}
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={wire.color === 'PE' ? '8 4' : undefined}
                  initial={{ pathLength: 0, opacity: 0.2 }}
                  animate={
                    isDismantling
                      ? { pathLength: 0, opacity: 0 }
                      : { pathLength: 1, opacity: 1 }
                  }
                  transition={{ duration: 0.48, ease: 'easeInOut' }}
                  filter={isHot || isHovered ? 'url(#wireGlow)' : undefined}
                />

                {/* Energized Current Flow Pulse Overlay */}
                {showFlow && wire.energized && !isDismantling && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity={0.55}
                    strokeWidth={Math.max(1.2, strokeW * 0.45)}
                    strokeDasharray="4 20"
                    strokeLinecap="round"
                    className="animate-wire-flow"
                    pointerEvents="none"
                  />
                )}

                {/* Ferrule / Terminal Crimp Dots */}
                <circle
                  cx={pStart.x}
                  cy={pStart.y}
                  r={2.6}
                  fill={col}
                  stroke="#0C0E11"
                  strokeWidth={0.8}
                />
                <circle
                  cx={pEnd.x}
                  cy={pEnd.y}
                  r={2.6}
                  fill={col}
                  stroke="#0C0E11"
                  strokeWidth={0.8}
                />

                {/* Unwire scissors badge on hover */}
                {tool === 'unwire' && isHovered && (
                  <text
                    x={(pStart.x + pEnd.x) / 2}
                    y={(pStart.y + pEnd.y) / 2 - 6}
                    textAnchor="middle"
                    fill="#FF5A46"
                    fontSize={10}
                    fontWeight={700}
                  >
                    ✕ снять провод
                  </text>
                )}
              </g>
            );
          })}

          {/* 6. Optional Translucent Front Plastron / Door Overlay */}
          {showCover && (
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              pointerEvents="none"
            >
              <polygon
                points={ptsStr([
                  { x: 4, y: 4, z: viewMode === 'iso' ? 52 : 0 },
                  { x: cabWorldW - 4, y: 4, z: viewMode === 'iso' ? 52 : 0 },
                  { x: cabWorldW - 4, y: cabWorldH - 4, z: viewMode === 'iso' ? 52 : 0 },
                  { x: 4, y: cabWorldH - 4, z: viewMode === 'iso' ? 52 : 0 },
                ])}
                fill="rgba(165, 200, 235, 0.08)"
                stroke="#4A5563"
                strokeWidth={2}
              />
              {(() => {
                const pt = project(18, 20, viewMode === 'iso' ? 52 : 0);
                return (
                  <text
                    x={pt.x}
                    y={pt.y}
                    fill="#9BA4AE"
                    fontSize={10}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    ПЛАСТРОН / ДВЕРЦА {ipRating}
                  </text>
                );
              })()}
            </motion.g>
          )}

          {/* 7. Placed Stickers (Brand Logos, Consumer Icons, Special Decals) */}
          {placedStickers.map((st) => {
            const zSticker = viewMode === 'iso' ? (st.onCover && showCover ? 53 : 43) : 0;
            const pos = project(st.x, st.y, zSticker);
            const s = st.scale || 1;
            const tr =
              viewMode === 'iso'
                ? `matrix(${(0.92 * s).toFixed(3)}, ${(0.19 * s).toFixed(3)}, 0, ${(0.95 * s).toFixed(3)}, ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`
                : `translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) scale(${s})`;
            const isSel = selectedStickerId === st.id;
            const badgeW = st.shape === 'round' ? 44 : st.category === 'brand' ? 116 : st.shape === 'hazard' ? 98 : 104;
            const badgeH = st.shape === 'round' ? 44 : st.category === 'brand' || st.shape === 'hazard' ? 34 : 30;

            return (
              <g
                key={st.id}
                transform={tr}
                style={{ cursor: tool === 'unwire' ? 'pointer' : 'grab' }}
                onPointerDown={(e) => {
                  if (tool === 'unwire' || !svgRef.current) return;
                  e.stopPropagation();
                  const rect = svgRef.current.getBoundingClientRect();
                  onSelectSticker(st.id);
                  setDragSticker({
                    id: st.id,
                    startSvgX: (e.clientX - rect.left) / zoom,
                    startSvgY: (e.clientY - rect.top) / zoom,
                    origX: st.x,
                    origY: st.y,
                  });
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (tool === 'unwire') {
                    onDeleteSticker(st.id);
                    return;
                  }
                  onSelectSticker(isSel ? null : st.id);
                }}
              >
                {/* Drop shadow */}
                <rect
                  x={2}
                  y={2}
                  width={badgeW}
                  height={badgeH}
                  rx={st.shape === 'round' ? 22 : 4}
                  fill="rgba(0,0,0,0.45)"
                />
                <StickerSvgContent sticker={st} />
                {isSel && (
                  <>
                    <rect
                      x={-3}
                      y={-3}
                      width={badgeW + 6}
                      height={badgeH + 6}
                      rx={st.shape === 'round' ? 25 : 6}
                      fill="none"
                      stroke="#FF6B2C"
                      strokeWidth={1.6}
                      strokeDasharray="4 2"
                    />
                    <g
                      transform={`translate(${badgeW + 2}, -2)`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSticker(st.id);
                      }}
                    >
                      <circle cx={0} cy={0} r={7.5} fill="#251718" stroke="#FF5A46" strokeWidth={1.2} />
                      <path d="M-2.5 -2.5 L2.5 2.5 M2.5 -2.5 L-2.5 2.5" stroke="#FF5A46" strokeWidth={1.4} strokeLinecap="round" />
                    </g>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom Wire Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2 border-t border-[#222830] bg-[#14181D] text-xs text-[#9BA4AE]">
        <div className="flex flex-wrap items-center gap-4">
          {(['L1', 'L2', 'L3', 'N', 'PE', 'BUS', 'CTRL'] as WireNetColor[]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3.5 h-1 rounded-full"
                style={{ backgroundColor: WIRE_COLORS[k].hex }}
              />
              <span>{WIRE_COLORS[k].name}</span>
            </span>
          ))}
        </div>
        <div className="font-mono text-[11px] text-[#7A8490]">
          Активно: {model.activeKw.toFixed(1)} кВт · Проводов: {renderedWires.length}
        </div>
      </div>
    </div>
  );
};
