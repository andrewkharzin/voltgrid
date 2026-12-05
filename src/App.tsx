import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Layers,
  Play,
  RotateCcw,
  Save,
  Printer,
  Eye,
  Zap,
  Cable,
  Wrench,
  SquareStack,
  Plus,
  Activity,
  ListChecks,
} from 'lucide-react';
import {
  BRANDS,
  CIRCUIT_TEMPLATES,
  createDemoState,
  labelCat,
  PALETTE_ITEMS,
  STICKER_TEMPLATES,
  WIRE_COLORS,
} from './data/catalog';
import {
  balanceCircuits,
  computeModel,
  roomCableLen,
} from './utils/electricalEngine';
import { PanelViewport } from './components/PanelViewport';
import { PaletteSidebar } from './components/PaletteSidebar';
import { InspectorSidebar } from './components/InspectorSidebar';
import { SimulatorView } from './components/SimulatorView';
import { ObjectView } from './components/ObjectView';
import { CircuitsView } from './components/CircuitsView';
import { SchemeView, buildOneLineSvgString } from './components/SchemeView';
import { CablesBomView } from './components/CablesBomView';
import { HardwareOscilloscope } from './components/HardwareOscilloscope';
import { ProjectConsumersDrawer } from './components/ProjectConsumersDrawer';
import type {
  AppState,
  Circuit,
  ComputedWire,
  EditorTool,
  FaultType,
  PlacedSticker,
  ProjectConfig,
  Room,
  SimLogEntry,
  SimulationState,
  StickerTemplate,
  ViewTab,
  ViewportMode,
  WireNetColor,
} from './types/cad';

const STORAGE_KEY = 'voltgrid_cad_v1';

interface ToastItem {
  id: string;
  msg: string;
  type: 'ok' | 'warn' | 'err' | 'info';
}

export default function App() {
  const [state, setState] = useState<AppState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.pj && Array.isArray(parsed.circuits)) {
          return {
            ...createDemoState(),
            ...parsed,
            customWires: Array.isArray(parsed.customWires) ? parsed.customWires : [],
            hiddenAutoWires: Array.isArray(parsed.hiddenAutoWires)
              ? parsed.hiddenAutoWires
              : [],
            placedStickers: Array.isArray(parsed.placedStickers)
              ? parsed.placedStickers
              : createDemoState().placedStickers,
            customStickers: Array.isArray(parsed.customStickers)
              ? parsed.customStickers
              : [],
          };
        }
      }
    } catch {
      // fallback to demo
    }
    return createDemoState();
  });

  const [sim, setSim] = useState<SimulationState>(() => ({
    running: false,
    fault: null,
    target: 'c1',
    level: 3,
    t: 0,
    I: 0,
    leak: 0,
    heat: 0,
    U: 230,
    voltageOverride: null,
    timerActive: true,
    contactorClosed: true,
    energyKwh: 142.4,
    tripped: new Set(),
    off: new Set(),
    log: [
      {
        id: 'init',
        t: new Date().toLocaleTimeString('ru-RU'),
        msg: 'Щит запитан. Автоматика и контрольные элементы активны.',
        type: 'info',
      },
    ],
  }));

  const [tab, setTab] = useState<ViewTab>('panel');
  const [viewMode, setViewMode] = useState<ViewportMode>('iso');
  const [tool, setTool] = useState<EditorTool>('select');
  const [wireColor, setWireColor] = useState<WireNetColor>('L1');
  const [wireSec, setWireSec] = useState<number>(2.5);
  const [showWires, setShowWires] = useState(true);
  const [showFlow, setShowFlow] = useState(true);
  const [showCover, setShowCover] = useState(false);
  const [wireFilter, setWireFilter] = useState<'all' | 'power' | 'out' | 'bus'>('all');
  const [wireThickness, setWireThickness] = useState<number>(2.4);
  const [selectedId, setSelectedId] = useState<string | null>('main');
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [surgeDamaged, setSurgeDamaged] = useState(false);

  // Animations state
  const [installingIds, setInstallingIds] = useState<Set<string>>(new Set());
  const [dismantlingIds, setDismantlingIds] = useState<Set<string>>(new Set());
  const [dismantlingWireIds, setDismantlingWireIds] = useState<Set<string>>(new Set());
  const [assemblyStep, setAssemblyStep] = useState<number | null>(null);
  const [wireAnimProgress, setWireAnimProgress] = useState<number | null>(null);
  const [isSequencing, setIsSequencing] = useState(false);
  const seqTimersRef = useRef<number[]>([]);

  // Simulator target & fault level + panel designer drawers
  const [simTargetCid, setSimTargetCid] = useState<string>('c1');
  const [faultLevel, setFaultLevel] = useState<number>(3);
  const [showScopePanel, setShowScopePanel] = useState<boolean>(false);
  const [showConsumersDrawer, setShowConsumersDrawer] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const model = useMemo(() => computeModel(state, sim), [state, sim]);

  const toast = useCallback((msg: string, type: ToastItem['type'] = 'info') => {
    const id = 't_' + Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, msg, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 2600);
  }, []);

  const addLog = useCallback((msg: string, type: SimLogEntry['type'] = 'info') => {
    const entry: SimLogEntry = {
      id: 'l_' + Date.now() + Math.random(),
      t: new Date().toLocaleTimeString('ru-RU'),
      msg,
      type,
    };
    setSim((prev) => ({ ...prev, log: [entry, ...prev.log].slice(0, 60) }));
  }, []);

  // Auto-persist
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Real-time electrical simulation & energy counter loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSim((prev) => {
        const target =
          state.circuits.find((c) => c.id === simTargetCid) || state.circuits[0];
        const baseI = target
          ? target.ph === 3
            ? (target.kw * 1000) / (Math.sqrt(3) * 400 * state.pj.cos)
            : (target.kw * 1000) / (230 * state.pj.cos)
          : 0;
        const Inom = target?.brk || 16;

        // Accumulate digital meter kWh
        const dKwh = (model.activeKw / 3600) * 0.25 * 18; // accelerated visible kWh tick
        let nextI = baseI;
        let nextLeak = 0;
        let nextU = prev.voltageOverride ?? 230;
        let nextHeat = prev.heat;
        let nextT = prev.t;
        let nextFault = prev.fault;
        let nextRunning = prev.running;
        const nextTripped = new Set(prev.tripped);
        const newLogs: SimLogEntry[] = [];

        const pushLog = (msg: string, type: SimLogEntry['type']) => {
          newLogs.push({
            id: 'sl_' + Date.now() + Math.random(),
            t: new Date().toLocaleTimeString('ru-RU'),
            msg,
            type,
          });
        };

        if (prev.fault && target) {
          nextT += 100;
          if (prev.fault === 'sc') {
            nextI = (Inom * 10 * prev.level) / 3;
            const grDev = model.dev.find((d) => d.cid === target.id);
            const mainDev = model.dev.find((d) => d.id === 'main');
            if (nextT >= 220 && grDev) {
              const badSel =
                mainDev && model.mainR / Inom < 1.6 && Math.random() < 0.35;
              const trippedDev = badSel ? mainDev : grDev;
              nextTripped.add(trippedDev.id);
              nextFault = null;
              nextRunning = false;
              pushLog(
                `${trippedDev.tag} отключился за 11 мс (электромагнитный расцепитель, ${Math.round(
                  nextI
                )} А)`,
                'err'
              );
              if (badSel) {
                pushLog(
                  'Нарушена селективность: отключился вводной автомат вместо группового!',
                  'warn'
                );
              }
            }
          } else if (prev.fault === 'leak') {
            nextLeak = 30 * prev.level;
            const grDev = model.dev.find((d) => d.cid === target.id);
            const diffDev =
              grDev?.kind === 'rcbo'
                ? grDev
                : grDev?.parent
                ? model.dev.find((d) => d.id === grDev.parent)
                : null;
            if (nextT >= 300) {
              if (diffDev) {
                nextTripped.add(diffDev.id);
                pushLog(
                  `${diffDev.tag} отключил утечку ${Math.round(nextLeak)} мА за 24 мс`,
                  'err'
                );
              } else {
                pushLog(
                  'УТЕЧКА НЕ ОТКЛЮЧЕНА: на выбранной линии отсутствует дифзащита!',
                  'err'
                );
              }
              nextFault = null;
              nextRunning = false;
            }
          } else if (prev.fault === 'over') {
            nextI = Inom * 1.45;
            nextHeat = Math.min(1.25, prev.heat + 0.08);
            const grDev = model.dev.find((d) => d.cid === target.id);
            if (nextHeat >= 1 && grDev) {
              nextTripped.add(grDev.id);
              pushLog(
                `${grDev.tag} сработал по тепловому расцепителю (1.45×Iн, перегрузка)`,
                'err'
              );
              nextFault = null;
              nextRunning = false;
            }
          } else if (prev.fault === 'nbreak') {
            nextU = 272;
            const relay = model.dev.find((d) => d.kind === 'relay');
            if (nextT >= 360) {
              if (relay) {
                nextTripped.add(relay.id);
                pushLog(
                  `${relay.tag} отсёк нагрузку при перенапряжении ${nextU} В`,
                  'err'
                );
              } else {
                pushLog('Перенапряжение 272 В не отсечено — нет реле напряжения', 'err');
              }
              nextFault = null;
              nextRunning = false;
            }
          } else if (prev.fault === 'surge') {
            nextI = baseI + Inom * 4;
            if (nextT >= 320) {
              const spd = model.dev.find((d) => d.kind === 'spd');
              if (spd) {
                setSurgeDamaged(true);
                pushLog(
                  `${spd.tag} погасил грозовой импульс 8/20 мкс (индикатор картриджа красный)`,
                  'warn'
                );
              } else {
                pushLog('Грозовой импульс прошёл в сеть — УЗИП отсутствует!', 'err');
              }
              nextFault = null;
              nextRunning = false;
            }
          } else if (prev.fault === 'arc') {
            nextI = baseI * (1.2 + Math.random() * 0.6);
            if (nextT >= 900) {
              pushLog(
                'Зафиксировано дуговое искрение в клемме (>0.9 с) — рекомендуется УЗДП',
                'warn'
              );
              nextFault = null;
              nextRunning = false;
            }
          }
        } else {
          nextHeat = Math.max(0, prev.heat - 0.04);
        }

        return {
          ...prev,
          I: nextI,
          leak: nextLeak,
          U: nextU,
          heat: nextHeat,
          t: nextT,
          fault: nextFault,
          running: nextRunning,
          tripped: nextTripped,
          energyKwh: +(prev.energyKwh + dKwh).toFixed(2),
          log: newLogs.length ? [...newLogs, ...prev.log].slice(0, 60) : prev.log,
        };
      });
    }, 120);

    return () => window.clearInterval(timer);
  }, [state.circuits, state.pj.cos, simTargetCid, model.activeKw, model.dev, model.mainR]);

  // Clear temporary install animation tags
  const markInstalling = useCallback((id: string) => {
    setInstallingIds((prev) => new Set(prev).add(id));
    window.setTimeout(() => {
      setInstallingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 650);
  }, []);

  // Sequenced Assembly / Dismantle Playback
  const clearSequencer = useCallback(() => {
    seqTimersRef.current.forEach((id) => window.clearTimeout(id));
    seqTimersRef.current = [];
    setIsSequencing(false);
  }, []);

  const runAssemblySequence = useCallback(() => {
    clearSequencer();
    setIsSequencing(true);
    const totalMods = model.dev.length;
    const totalWires = model.wires.length;
    setAssemblyStep(0);
    setWireAnimProgress(0);
    setSim((p) => ({ ...p, off: new Set(['main']) }));
    toast('Запуск анимации сборки щита...', 'info');

    for (let i = 1; i <= totalMods; i++) {
      const tId = window.setTimeout(() => {
        setAssemblyStep(i);
        const d = model.dev[i - 1];
        if (d) markInstalling(d.id);
      }, i * 150);
      seqTimersRef.current.push(tId);
    }

    const wireStart = (totalMods + 1) * 150;
    for (let w = 1; w <= totalWires; w++) {
      const tId = window.setTimeout(() => {
        setWireAnimProgress(w);
      }, wireStart + w * 65);
      seqTimersRef.current.push(tId);
    }

    const doneAt = wireStart + (totalWires + 2) * 65;
    const endId = window.setTimeout(() => {
      setAssemblyStep(null);
      setWireAnimProgress(null);
      setIsSequencing(false);
      setSim((p) => ({ ...p, off: new Set(), tripped: new Set() }));
      addLog('Сборка щита завершена. Подано вводное напряжение.', 'ok');
      toast('Щит собран и поставлен под напряжение', 'ok');
    }, doneAt);
    seqTimersRef.current.push(endId);
  }, [clearSequencer, model.dev, model.wires.length, markInstalling, addLog, toast]);

  const runDismantleSequence = useCallback(() => {
    clearSequencer();
    setIsSequencing(true);
    const totalMods = model.dev.length;
    const totalWires = model.wires.length;
    setSim((p) => ({ ...p, off: new Set(['main']) }));
    addLog('Отключение питания и старт пошагового демонтажа щита.', 'warn');
    toast('Запуск демонтажа проводов и аппаратов...', 'warn');

    setAssemblyStep(totalMods);
    setWireAnimProgress(totalWires);

    for (let w = totalWires - 1; w >= 0; w--) {
      const stepIdx = totalWires - w;
      const tId = window.setTimeout(() => {
        setWireAnimProgress(w);
      }, stepIdx * 45);
      seqTimersRef.current.push(tId);
    }

    const modStart = (totalWires + 2) * 45;
    for (let m = totalMods - 1; m >= 0; m--) {
      const stepIdx = totalMods - m;
      const tId = window.setTimeout(() => {
        setAssemblyStep(m);
      }, modStart + stepIdx * 110);
      seqTimersRef.current.push(tId);
    }

    const endId = window.setTimeout(() => {
      setIsSequencing(false);
      toast('Щит демонтирован. Нажмите «Сборка щита» для монтажа.', 'info');
    }, modStart + (totalMods + 2) * 110);
    seqTimersRef.current.push(endId);
  }, [clearSequencer, model.dev.length, model.wires.length, addLog, toast]);

  // Switching, Testing & Dismantling handlers
  const handleToggleLever = useCallback(
    (id: string) => {
      const dev = model.dev.find((d) => d.id === id);
      if (!dev) return;
      if (sim.tripped.has(id)) {
        toast(`${dev.tag} в аварии — сначала взведите расцепитель`, 'warn');
        return;
      }
      setSim((prev) => {
        const nextOff = new Set(prev.off);
        const turningOff = !nextOff.has(id);
        if (turningOff) nextOff.add(id);
        else nextOff.delete(id);
        return {
          ...prev,
          off: nextOff,
        };
      });
      addLog(
        `${dev.tag} ${sim.off.has(id) ? 'включён вручную' : 'отключён вручную'}`,
        'info'
      );
    },
    [model.dev, sim.tripped, sim.off, addLog, toast]
  );

  const handleTestRcd = useCallback(
    (id: string) => {
      const dev = model.dev.find((d) => d.id === id);
      if (!dev || !dev.testable) return;
      if (sim.off.has(id) || sim.tripped.has(id)) {
        toast(`${dev.tag} уже отключён`, 'warn');
        return;
      }
      addLog(`Нажата кнопка TEST на ${dev.tag}...`, 'info');
      window.setTimeout(() => {
        const ms = Math.round(16 + Math.random() * 14);
        setSim((prev) => {
          const next = new Set(prev.tripped);
          next.add(id);
          return { ...prev, tripped: next };
        });
        addLog(`${dev.tag} отработал по кнопке TEST за ${ms} мс (норма ≤300 мс)`, 'ok');
        toast(`${dev.tag} · тест пройден (${ms} мс)`, 'ok');
      }, 280);
    },
    [model.dev, sim.off, sim.tripped, addLog, toast]
  );

  const handleResetTrip = useCallback(
    (id: string) => {
      const dev = model.dev.find((d) => d.id === id);
      setSim((prev) => {
        const next = new Set(prev.tripped);
        next.delete(id);
        return { ...prev, tripped: next, fault: null, running: false };
      });
      setSurgeDamaged(false);
      if (dev) {
        addLog(`${dev.tag} взведён в рабочее положение`, 'ok');
        toast(`${dev.tag} взведён`, 'ok');
      }
    },
    [addLog, toast]
  );

  const handleMoveToRail = useCallback(
    (devId: string, railIdx: number, insertIdx: number) => {
      setState((prev) => {
        const currentRails = prev.rails.length
          ? prev.rails.map((r) => r.slice())
          : Array.from({ length: Math.max(1, model.rows) }, () => [] as string[]);
        // Ensure all current devs exist in currentRails
        const placed = new Set(currentRails.flat());
        model.dev.forEach((d) => {
          if (!placed.has(d.id)) {
            let r = currentRails.find((rr) => rr.length < prev.pj.rail);
            if (!r) {
              r = [];
              currentRails.push(r);
            }
            r.push(d.id);
          }
        });
        const cleaned = currentRails.map((r) => r.filter((id) => id !== devId));
        while (cleaned.length <= railIdx) cleaned.push([]);
        cleaned[railIdx].splice(insertIdx, 0, devId);
        return { ...prev, rails: cleaned };
      });
      markInstalling(devId);
    },
    [model.dev, model.rows, markInstalling]
  );

  const handleMoveDir = useCallback(
    (devId: string, dir: 'l' | 'r' | 'u' | 'd') => {
      const baseRails = state.rails.length
        ? state.rails.map((r) => r.slice())
        : (() => {
            const out: string[][] = [];
            const ids = model.dev.map((d) => d.id);
            let cur: string[] = [];
            let curMod = 0;
            for (const d of model.dev) {
              if (curMod + d.mod > state.pj.rail && cur.length) {
                out.push(cur);
                cur = [];
                curMod = 0;
              }
              cur.push(d.id);
              curMod += d.mod;
            }
            if (cur.length) out.push(cur);
            return out.map((r) => r.filter((id) => ids.includes(id)));
          })();

      const ri = baseRails.findIndex((r) => r.includes(devId));
      if (ri < 0) return;
      const r = baseRails[ri];
      const idx = r.indexOf(devId);

      if (dir === 'l' && idx > 0) {
        r.splice(idx, 1);
        r.splice(idx - 1, 0, devId);
      } else if (dir === 'r' && idx < r.length - 1) {
        r.splice(idx, 1);
        r.splice(idx + 1, 0, devId);
      } else if (dir === 'u' && ri > 0) {
        r.splice(idx, 1);
        baseRails[ri - 1].push(devId);
      } else if (dir === 'd' && ri < baseRails.length - 1) {
        r.splice(idx, 1);
        baseRails[ri + 1].push(devId);
      }
      setState((prev) => ({ ...prev, rails: baseRails }));
      markInstalling(devId);
    },
    [state.rails, state.pj.rail, model.dev, markInstalling]
  );

  const handleAddPalette = useCallback(
    (palIdx: number, railIdx?: number, insertIdx?: number) => {
      const tpl = PALETTE_ITEMS[palIdx];
      if (!tpl) return;
      const newId = 'x_' + Date.now() + '_' + Math.floor(Math.random() * 100);
      const tagPrefix =
        tpl.kind === 'mcb'
          ? 'QF'
          : tpl.kind === 'rcd'
          ? 'QD'
          : tpl.kind === 'rcbo'
          ? 'QFD'
          : tpl.kind === 'contactor'
          ? 'KM'
          : tpl.kind === 'timer'
          ? 'KT'
          : 'X';
      const newExtra = {
        id: newId,
        kind: tpl.kind,
        tag: `${tagPrefix}${state.extra.length + 1}`,
        name: tpl.n,
        rating: tpl.r,
        mod: tpl.mod,
        amp: tpl.amp,
        poles: tpl.poles,
        ma: tpl.ma,
        price: tpl.price,
      };
      setState((prev) => {
        const nextRails = prev.rails.map((r) => r.slice());
        if (railIdx !== undefined) {
          while (nextRails.length <= railIdx) nextRails.push([]);
          nextRails[railIdx].splice(insertIdx ?? nextRails[railIdx].length, 0, newId);
        }
        return {
          ...prev,
          extra: [...prev.extra, newExtra],
          rails: nextRails,
        };
      });
      setSelectedId(newId);
      markInstalling(newId);
      toast(`Установлен: ${tpl.n}`, 'ok');
    },
    [state.extra.length, markInstalling, toast]
  );

  const handleDismantleModule = useCallback(
    (id: string) => {
      const dev = model.dev.find((d) => d.id === id);
      if (!dev) return;
      const isExtra = state.extra.some((e) => e.id === id);
      if (!isExtra && !dev.cid) {
        toast('Отключите вводной/опциональный аппарат в разделе «Объект»', 'warn');
        return;
      }

      setDismantlingIds((prev) => new Set(prev).add(id));
      window.setTimeout(() => {
        setState((prev) => ({
          ...prev,
          extra: prev.extra.filter((e) => e.id !== id),
          circuits: dev.cid ? prev.circuits.filter((c) => c.id !== dev.cid) : prev.circuits,
          rails: prev.rails.map((r) => r.filter((x) => x !== id)),
          customWires: prev.customWires.filter(
            (w) => w.fromDev !== id && w.toDev !== id
          ),
        }));
        setDismantlingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        if (selectedId === id) setSelectedId(null);
        addLog(`Демонтирован аппарат ${dev.tag} (${dev.n})`, 'warn');
        toast(`Демонтирован ${dev.tag}`, 'info');
      }, 360);
    },
    [model.dev, state.extra, selectedId, addLog, toast]
  );

  const handleConnectWire = useCallback(
    (fromDev: string, fromPin: string, toDev: string, toPin: string) => {
      const id = 'cw_' + Date.now();
      const fd = model.dev.find((d) => d.id === fromDev);
      const td = model.dev.find((d) => d.id === toDev);
      setState((prev) => ({
        ...prev,
        customWires: [
          ...prev.customWires,
          {
            id,
            fromDev,
            fromPin,
            toDev,
            toPin,
            color: wireColor,
            sec: wireSec,
            label: `${fd?.tag || fromDev} → ${td?.tag || toDev} (${wireSec} мм²)`,
          },
        ],
      }));
      addLog(
        `Проложен провод ${WIRE_COLORS[wireColor].name} ${wireSec} мм²: ${fd?.tag || fromDev} → ${td?.tag || toDev}`,
        'ok'
      );
      toast('Провод смонтирован', 'ok');
    },
    [model.dev, wireColor, wireSec, addLog, toast]
  );

  const handleDismantleWire = useCallback(
    (wire: ComputedWire) => {
      setDismantlingWireIds((prev) => new Set(prev).add(wire.id));
      window.setTimeout(() => {
        setState((prev) => ({
          ...prev,
          customWires: wire.custom
            ? prev.customWires.filter((w) => w.id !== wire.id)
            : prev.customWires,
          hiddenAutoWires: wire.custom
            ? prev.hiddenAutoWires
            : [...prev.hiddenAutoWires, wire.id],
        }));
        setDismantlingWireIds((prev) => {
          const next = new Set(prev);
          next.delete(wire.id);
          return next;
        });
        addLog(`Демонтирован провод: ${wire.label || wire.color}`, 'warn');
        toast('Провод демонтирован', 'info');
      }, 420);
    },
    [addLog, toast]
  );

  const handleAutoGenerateCircuits = useCallback(() => {
    const generated: Circuit[] = [];
    let idx = 1;
    for (const r of state.rooms) {
      if (!r.devs.length) continue;
      const groups: Record<string, { kw: number; mot: boolean; ph: 1 | 3; cat: string }> = {};
      for (const d of r.devs) {
        const key = `${d.cat}|${d.ph}`;
        if (!groups[key]) groups[key] = { kw: 0, mot: false, ph: d.ph, cat: d.cat };
        groups[key].kw += d.kw * d.q;
        groups[key].mot = groups[key].mot || d.mot;
      }
      for (const g of Object.values(groups)) {
        generated.push({
          id: 'cg_' + idx++,
          n: `${r.name} · ${labelCat(g.cat)}`,
          rid: r.id,
          kw: +g.kw.toFixed(2),
          ph: g.ph === 3 && state.pj.ph === 3 ? 3 : 1,
          cat: g.cat,
          wet: r.wet > 0 || g.cat === 'wet' || g.cat === 'ev',
          out: r.type === 'outdoor' || g.cat === 'out',
          mot: g.mot,
          L: roomCableLen(r, g.cat),
          assign: 'L1',
          brk: null,
          cab: null,
          ku: r.ku,
        });
      }
    }
    setState((prev) => ({
      ...prev,
      circuits: balanceCircuits(generated, prev.pj.ph),
      rails: [],
    }));
    toast(`Сформировано ${generated.length} групп из объекта`, 'ok');
    setTab('panel');
  }, [state.rooms, state.pj.ph, toast]);

  const handleSelectModule = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (id) {
        setSelectedStickerId(null);
        const d = model.dev.find((x) => x.id === id);
        if (d?.cid) setSimTargetCid(d.cid);
      }
    },
    [model.dev]
  );

  const handleSelectSticker = useCallback((id: string | null) => {
    setSelectedStickerId(id);
    if (id) setSelectedId(null);
  }, []);

  const handleAddSticker = useCallback(
    (tpl: StickerTemplate, x?: number, y?: number) => {
      const idx = state.placedStickers.length;
      const defaultX =
        tpl.category === 'brand'
          ? 455 - (idx % 3) * 105
          : tpl.category === 'special'
          ? 68 + (idx % 4) * 108
          : 72 + (idx % 5) * 92;
      const defaultY =
        tpl.category === 'brand'
          ? 14
          : tpl.category === 'special'
          ? 16 + Math.floor(idx / 4) * 38
          : 174 + (Math.floor(idx / 5) % 2) * 148;

      const newSticker: PlacedSticker = {
        id: 'ps_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        templateId: tpl.id,
        category: tpl.category,
        title: tpl.title,
        subtitle: tpl.subtitle,
        icon: tpl.icon,
        color: tpl.color,
        bg: tpl.bg,
        brandKey: tpl.brandKey,
        shape: tpl.shape,
        x: Math.round(x ?? defaultX),
        y: Math.round(y ?? defaultY),
        scale: 1,
        onCover: true,
      };
      setState((prev) => ({
        ...prev,
        placedStickers: [...prev.placedStickers, newSticker],
      }));
      setSelectedStickerId(newSticker.id);
      setSelectedId(null);
      toast(`Наклеен стикер: ${tpl.title}`, 'ok');
    },
    [state.placedStickers.length, toast]
  );

  const handleMoveSticker = useCallback((id: string, x: number, y: number) => {
    setState((prev) => ({
      ...prev,
      placedStickers: prev.placedStickers.map((s) =>
        s.id === id ? { ...s, x: Math.round(x), y: Math.round(y) } : s
      ),
    }));
  }, []);

  const handleUpdateSticker = useCallback(
    (id: string, patch: Partial<PlacedSticker>) => {
      setState((prev) => ({
        ...prev,
        placedStickers: prev.placedStickers.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
    },
    []
  );

  const handleDeleteSticker = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        placedStickers: prev.placedStickers.filter((s) => s.id !== id),
      }));
      setSelectedStickerId((cur) => (cur === id ? null : cur));
      toast('Стикер удалён', 'info');
    },
    [toast]
  );

  const handleCreateCustomSticker = useCallback(
    (tplInput: Omit<StickerTemplate, 'id'>) => {
      const created: StickerTemplate = {
        ...tplInput,
        id: 'stc_' + Date.now(),
        custom: true,
      };
      setState((prev) => ({
        ...prev,
        customStickers: [created, ...prev.customStickers],
      }));
      handleAddSticker(created);
    },
    [handleAddSticker]
  );

  const handleDeleteCustomSticker = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customStickers: prev.customStickers.filter((s) => s.id !== id),
      }));
      toast('Шаблон стикера удалён', 'info');
    },
    [toast]
  );

  const handleAutoApplyStickers = useCallback(() => {
    const existingTplIds = new Set(state.placedStickers.map((s) => s.templateId));
    const toAdd: PlacedSticker[] = [];

    const brandTpl = STICKER_TEMPLATES.find((t) => t.brandKey === state.pj.brand);
    if (brandTpl && !existingTplIds.has(brandTpl.id)) {
      toAdd.push({
        id: 'ps_auto_brand_' + Date.now(),
        templateId: brandTpl.id,
        category: brandTpl.category,
        title: brandTpl.title,
        subtitle: brandTpl.subtitle,
        icon: brandTpl.icon,
        color: brandTpl.color,
        bg: brandTpl.bg,
        brandKey: brandTpl.brandKey,
        shape: brandTpl.shape,
        x: 472,
        y: 16,
        scale: 1,
        onCover: true,
      });
      existingTplIds.add(brandTpl.id);
    }

    const hvTpl = STICKER_TEMPLATES.find((t) => t.id === 'st_spec_hv');
    if (hvTpl && !existingTplIds.has(hvTpl.id)) {
      toAdd.push({
        id: 'ps_auto_hv_' + Date.now(),
        templateId: hvTpl.id,
        category: hvTpl.category,
        title: hvTpl.title,
        subtitle: hvTpl.subtitle,
        icon: hvTpl.icon,
        color: hvTpl.color,
        bg: hvTpl.bg,
        shape: hvTpl.shape,
        x: 68,
        y: 14,
        scale: 0.95,
        onCover: true,
      });
      existingTplIds.add(hvTpl.id);
    }

    const catMap: Record<string, string> = {
      light: 'st_cons_light',
      socket: 'st_cons_socket',
      power: 'st_cons_kitchen',
      wet: 'st_cons_bath',
      heat: 'st_cons_heat',
      clima: 'st_cons_clima',
      ev: 'st_cons_ev',
      out: 'st_cons_gate',
    };

    let slot = 0;
    for (const item of model.circ) {
      const tplId = catMap[item.c.cat];
      if (!tplId || existingTplIds.has(tplId)) continue;
      const tpl = STICKER_TEMPLATES.find((t) => t.id === tplId);
      if (!tpl) continue;
      existingTplIds.add(tplId);
      toAdd.push({
        id: 'ps_auto_' + tplId + '_' + Date.now() + '_' + slot,
        templateId: tpl.id,
        category: tpl.category,
        title: tpl.title,
        subtitle: tpl.subtitle,
        icon: tpl.icon,
        color: tpl.color,
        bg: tpl.bg,
        shape: tpl.shape,
        x: 70 + (slot % 5) * 96,
        y: 176 + Math.floor(slot / 5) * 148,
        scale: 0.9,
        onCover: true,
      });
      slot++;
    }

    if (!toAdd.length) {
      toast('Все стикеры проекта уже размещены на щите', 'info');
      return;
    }

    setState((prev) => ({
      ...prev,
      placedStickers: [...prev.placedStickers, ...toAdd],
    }));
    toast(`Добавлено ${toAdd.length} стикеров по проекту`, 'ok');
  }, [state.placedStickers, state.pj.brand, model.circ, toast]);

  const selectedModule = model.dev.find((d) => d.id === selectedId) || null;
  const selectedSticker =
    state.placedStickers.find((s) => s.id === selectedStickerId) || null;
  const errCount = model.ck.filter((c) => c.s === 'err').length;
  const totalConsumersCount = state.rooms.reduce(
    (s, r) => s + r.devs.reduce((a, d) => a + d.q, 0),
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#111418] text-[#EDF0F3]">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="no-print sticky top-0 z-40 h-16 px-6 border-b border-[#232931] bg-[#111418]/95 backdrop-blur-md flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setTab('panel');
          }}
          className="text-lg font-display font-bold tracking-tight text-[#EDF0F3] whitespace-nowrap shrink-0"
        >
          VoltGrid <span className="text-[#FF6B2C]">CAD</span>
        </a>

        <nav className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              ['panel', 'Щит 2D / 3D'],
              ['object', 'Объект'],
              ['circuits', 'Группы'],
              ['sim', 'Симулятор'],
              ['scheme', 'Схема'],
              ['cables', 'Кабели и смета'],
            ] as [ViewTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'text-[#EDF0F3]'
                  : 'text-[#8C96A2] hover:text-[#EDF0F3]'
              }`}
            >
              {label}
              {key === 'cables' && errCount > 0 && (
                <span className="ml-1.5 text-xs font-mono text-[#FF5A46]">
                  ({errCount})
                </span>
              )}
              {tab === key && (
                <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#FF6B2C] rounded-full" />
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF6B2C] hover:bg-[#FF7D45] text-xs font-semibold text-[#111418] transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Печать / PDF
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-5 flex flex-col">
        {tab === 'panel' && (
          <div className="flex-1 flex flex-col gap-4">
            {/* Workspace Control Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#171B20] border border-[#272D35]">
              {/* Projection Mode Switch */}
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#101317] border border-[#242A32]">
                  <button
                    type="button"
                    onClick={() => setViewMode('2d')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      viewMode === '2d'
                        ? 'bg-[#FF6B2C] text-[#111418] font-semibold'
                        : 'text-[#9BA4AE] hover:text-white'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    2D План
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('iso')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      viewMode === 'iso'
                        ? 'bg-[#FF6B2C] text-[#111418] font-semibold'
                        : 'text-[#9BA4AE] hover:text-white'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    Half-3D Изометрия
                  </button>
                </div>

                {/* Visibility toggles */}
                <button
                  type="button"
                  onClick={() => setShowWires((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    showWires
                      ? 'bg-[#1D242C] border-[#384350] text-[#EDF0F3]'
                      : 'bg-[#12161B] border-[#252B33] text-[#7A8490]'
                  }`}
                >
                  <Cable className="w-3.5 h-3.5 text-[#FF6B2C]" />
                  Провода
                </button>

                <button
                  type="button"
                  onClick={() => setShowFlow((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    showFlow
                      ? 'bg-[#1D242C] border-[#384350] text-[#EDF0F3]'
                      : 'bg-[#12161B] border-[#252B33] text-[#7A8490]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-[#4FBF8B]" />
                  Ток
                </button>

                <button
                  type="button"
                  onClick={() => setShowCover((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    showCover
                      ? 'bg-[#1D242C] border-[#384350] text-[#EDF0F3]'
                      : 'bg-[#12161B] border-[#252B33] text-[#7A8490]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 text-[#6FA8FF]" />
                  Пластрон
                </button>

                <button
                  type="button"
                  onClick={() => setShowScopePanel((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    showScopePanel
                      ? 'bg-[#FF6B2C]/20 border-[#FF6B2C] text-[#FFA05C]'
                      : 'bg-[#1D242C] hover:border-[#FF6B2C] border-[#384350] text-[#EDF0F3]'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5 text-[#FF6B2C]" />
                  Осциллограф
                </button>

                {/* Wire Layer Filter */}
                <div className="hidden xl:flex items-center gap-1 p-1 rounded-lg bg-[#101317] border border-[#242A32]">
                  {(
                    [
                      ['all', 'Все'],
                      ['power', 'Питание'],
                      ['out', 'Линии'],
                      ['bus', 'Шины'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWireFilter(k)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        wireFilter === k
                          ? 'bg-[#252D37] text-white'
                          : 'text-[#7A8490] hover:text-[#CBD2DA]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Assembly / Dismantle Animation & Layout Actions */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isSequencing}
                  onClick={runAssemblySequence}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4FBF8B]/15 hover:bg-[#4FBF8B]/25 border border-[#2C5844] text-xs font-semibold text-[#4FBF8B] disabled:opacity-50 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  Сборка щита
                </button>
                <button
                  type="button"
                  disabled={isSequencing}
                  onClick={runDismantleSequence}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF5A46]/15 hover:bg-[#FF5A46]/25 border border-[#5B2B25] text-xs font-semibold text-[#FF5A46] disabled:opacity-50 transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Демонтаж
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setState((p) => ({ ...p, rails: [] }));
                    toast('DIN-компоновка пересобрана', 'ok');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C2128] hover:border-[#FF6B2C] border border-[#2D3540] text-xs text-[#CBD2DA] transition-colors"
                >
                  <SquareStack className="w-3.5 h-3.5" />
                  Авто-DIN
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setState((p) => ({ ...p, rails: [...p.rails, []] }))
                  }
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1C2128] hover:border-[#FF6B2C] border border-[#2D3540] text-xs text-[#CBD2DA]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Рейка
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setState(createDemoState());
                    setSim((p) => ({ ...p, tripped: new Set(), off: new Set(), fault: null }));
                    setSurgeDamaged(false);
                    toast('Демо-проект восстановлен', 'ok');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1C2128] hover:border-[#FF6B2C] border border-[#2D3540] text-xs text-[#CBD2DA]"
                  title="Сбросить к демо-щиту"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
                    toast('Проект сохранён в браузере', 'ok');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1C2128] hover:border-[#FF6B2C] border border-[#2D3540] text-xs text-[#CBD2DA]"
                  title="Сохранить проект"
                >
                  <Save className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 3-Column CAD Studio */}
            <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_310px] gap-4 items-stretch min-h-[640px]">
              <PaletteSidebar
                tool={tool}
                wireColor={wireColor}
                wireSec={wireSec}
                hiddenAutoCount={state.hiddenAutoWires.length}
                customStickers={state.customStickers}
                onSetTool={setTool}
                onSetWireColor={setWireColor}
                onSetWireSec={setWireSec}
                onRestoreAutoWires={() => {
                  setState((p) => ({ ...p, hiddenAutoWires: [] }));
                  toast('Снятые провода восстановлены', 'ok');
                }}
                onQuickAddModule={(idx) => handleAddPalette(idx)}
                onAddSticker={(tpl) => handleAddSticker(tpl)}
                onCreateCustomSticker={handleCreateCustomSticker}
                onDeleteCustomSticker={handleDeleteCustomSticker}
                onAutoApplyStickers={handleAutoApplyStickers}
              />

              <PanelViewport
                model={model}
                rails={state.rails}
                railCapacity={state.pj.rail}
                ipRating={state.pj.ip}
                brandName={(BRANDS[state.pj.brand] || BRANDS.se).n}
                viewMode={viewMode}
                tool={tool}
                wireColor={wireColor}
                showWires={showWires}
                showFlow={showFlow}
                showCover={showCover}
                wireFilter={wireFilter}
                wireThickness={wireThickness}
                selectedId={selectedId}
                placedStickers={state.placedStickers}
                selectedStickerId={selectedStickerId}
                voltageBus={sim.voltageOverride ?? sim.U}
                energyKwh={sim.energyKwh}
                timerActive={sim.timerActive}
                contactorClosed={sim.contactorClosed}
                surgeDamaged={surgeDamaged}
                installingIds={installingIds}
                dismantlingIds={dismantlingIds}
                dismantlingWireIds={dismantlingWireIds}
                assemblyStep={assemblyStep}
                wireAnimProgress={wireAnimProgress}
                onSelectModule={handleSelectModule}
                onSelectSticker={handleSelectSticker}
                onMoveSticker={handleMoveSticker}
                onDropSticker={(tpl, x, y) => handleAddSticker(tpl, x, y)}
                onDeleteSticker={handleDeleteSticker}
                onToggleLever={handleToggleLever}
                onTestRcd={handleTestRcd}
                onResetTrip={handleResetTrip}
                onMoveToRail={handleMoveToRail}
                onDropPalette={handleAddPalette}
                onConnectWire={handleConnectWire}
                onDismantleWire={handleDismantleWire}
                onDismantleModule={handleDismantleModule}
              />

              <InspectorSidebar
                model={model}
                selectedModule={selectedModule}
                selectedSticker={selectedSticker}
                voltageOverride={sim.voltageOverride}
                timerActive={sim.timerActive}
                contactorClosed={sim.contactorClosed}
                is3Phase={state.pj.ph === 3}
                onToggleLever={handleToggleLever}
                onTestRcd={handleTestRcd}
                onResetTrip={handleResetTrip}
                onMoveModule={handleMoveDir}
                onDismantleModule={handleDismantleModule}
                onDismantleWire={handleDismantleWire}
                onUpdateSticker={handleUpdateSticker}
                onDeleteSticker={handleDeleteSticker}
                onSetVoltageOverride={(v) => {
                  setSim((p) => ({ ...p, voltageOverride: v }));
                  if (v !== null && (v > 255 || v < 170)) {
                    addLog(`Напряжение сети ${v} В — сработала защита KV1`, 'warn');
                  }
                }}
                onToggleTimer={() => {
                  setSim((p) => {
                    const next = !p.timerActive;
                    addLog(`Астро-таймер KT1: канал CH1 ${next ? 'включён' : 'выключен'}`, 'info');
                    return { ...p, timerActive: next };
                  });
                }}
                onToggleContactor={() => {
                  setSim((p) => {
                    const next = !p.contactorClosed;
                    addLog(`Контактор KM1 ${next ? 'замкнут' : 'разомкнут'}`, 'info');
                    return { ...p, contactorClosed: next };
                  });
                }}
                onAutoBalance={() => {
                  setState((p) => ({
                    ...p,
                    circuits: balanceCircuits(p.circuits, p.pj.ph),
                  }));
                  toast('Фазы сбалансированы', 'ok');
                }}
              />
            </div>

            {/* Docked Hardware Oscilloscope inside Panel Designer */}
            {showScopePanel && (
              <HardwareOscilloscope
                model={model}
                sim={sim}
                compact
                selectedTargetCid={simTargetCid}
                faultLevel={faultLevel}
                onSelectTargetCid={setSimTargetCid}
                onSetFaultLevel={setFaultLevel}
                onStartFault={(fault: FaultType) => {
                  if (sim.tripped.size) {
                    toast('Сначала сбросьте активные аварии', 'warn');
                    return;
                  }
                  setSim((p) => ({
                    ...p,
                    fault,
                    level: faultLevel,
                    t: 0,
                    heat: 0,
                    running: true,
                  }));
                  addLog(`Осциллограф: запущен тест ${fault.toUpperCase()} ×${faultLevel}`, 'warn');
                }}
                onTestAllRcds={() => {
                  const list = model.dev.filter(
                    (d) => d.testable && d.state === 'on'
                  );
                  if (!list.length) {
                    toast('Нет активных УЗО / АВДТ для теста', 'warn');
                    return;
                  }
                  list.forEach((d, idx) => {
                    window.setTimeout(() => handleTestRcd(d.id), idx * 450);
                  });
                }}
                onResetFaults={() => {
                  setSim((p) => ({
                    ...p,
                    tripped: new Set(),
                    fault: null,
                    running: false,
                    heat: 0,
                    t: 0,
                    voltageOverride: null,
                  }));
                  setSurgeDamaged(false);
                  addLog('Аварии сброшены с панели осциллографа.', 'ok');
                  toast('Аварии сброшены', 'ok');
                }}
                onClose={() => setShowScopePanel(false)}
              />
            )}

            {/* Bottom Toolbar: Wire Thickness + Project Consumers Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-[#171B20] border border-[#272D35] text-xs text-[#9BA4AE]">
              <div className="flex items-center gap-3">
                <span>Толщина проводов:</span>
                <input
                  type="range"
                  min={1.2}
                  max={4.5}
                  step={0.3}
                  value={wireThickness}
                  onChange={(e) => setWireThickness(Number(e.target.value))}
                  className="w-28 accent-[#FF6B2C]"
                />
                <span className="font-mono text-[#EDF0F3]">{wireThickness}px</span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-[11px] hidden md:inline">
                  Двойной клик по автомату — переключить тумблер · Занято {model.used}/{model.cabMod} мод.
                </span>
                <button
                  type="button"
                  onClick={() => setShowConsumersDrawer((v) => !v)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    showConsumersDrawer
                      ? 'bg-[#FF6B2C] border-[#FF6B2C] text-[#111418]'
                      : 'bg-[#1D232B] hover:border-[#FF6B2C] border-[#323A45] text-[#EDF0F3]'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  Вывод потребителей проекта ({totalConsumersCount})
                </button>
              </div>
            </div>

            {showConsumersDrawer && (
              <ProjectConsumersDrawer
                state={state}
                model={model}
                onSelectBreaker={(devId) => {
                  handleSelectModule(devId);
                  toast('Аппарат выбран на схеме щита', 'info');
                }}
                onClose={() => setShowConsumersDrawer(false)}
              />
            )}
          </div>
        )}

        {tab === 'object' && (
          <ObjectView
            state={state}
            model={model}
            onUpdateProject={(patch: Partial<ProjectConfig>) =>
              setState((p) => ({
                ...p,
                pj: { ...p.pj, ...patch },
                rails:
                  patch.rail !== undefined || patch.brand !== undefined || patch.mainIn !== undefined || patch.opts !== undefined
                    ? []
                    : p.rails,
              }))
            }
            onAddFloor={() =>
              setState((p) => ({
                ...p,
                floors: [
                  ...p.floors,
                  {
                    id: 'f_' + Date.now(),
                    name: `Этаж ${p.floors.length + 1}`,
                    level: p.floors.length,
                  },
                ],
              }))
            }
            onDeleteFloor={(fid) =>
              setState((p) => ({
                ...p,
                floors: p.floors.filter((f) => f.id !== fid),
                rooms: p.rooms.filter((r) => r.fid !== fid),
              }))
            }
            onSaveRoom={(room: Room, isNew: boolean) =>
              setState((p) => ({
                ...p,
                rooms: isNew
                  ? [...p.rooms, room]
                  : p.rooms.map((r) => (r.id === room.id ? room : r)),
              }))
            }
            onDeleteRoom={(rid) =>
              setState((p) => ({
                ...p,
                rooms: p.rooms.filter((r) => r.id !== rid),
              }))
            }
            onAutoGenerateCircuits={handleAutoGenerateCircuits}
          />
        )}

        {tab === 'circuits' && (
          <CircuitsView
            model={model}
            rooms={state.rooms}
            is3Phase={state.pj.ph === 3}
            onAddTemplate={(tpl) => {
              const c: Circuit = {
                id: 'c_' + Date.now(),
                n: tpl.n,
                rid: null,
                kw: tpl.kw,
                ph: tpl.ph === 3 && state.pj.ph === 3 ? 3 : 1,
                cat: tpl.cat,
                wet: tpl.wet,
                out: tpl.out,
                mot: tpl.mot,
                L: tpl.out ? 32 : 18,
                assign: 'L1',
                brk: null,
                cab: null,
                ku: 0.7,
              };
              setState((p) => ({
                ...p,
                circuits: balanceCircuits([...p.circuits, c], p.pj.ph),
              }));
              toast(`Добавлена группа: ${tpl.n}`, 'ok');
            }}
            onAddEmpty={() => {
              const c: Circuit = {
                id: 'c_' + Date.now(),
                n: 'Новая группа',
                rid: null,
                kw: 1.5,
                ph: 1,
                cat: 'socket',
                wet: false,
                out: false,
                mot: false,
                L: 20,
                assign: 'L1',
                brk: null,
                cab: null,
                ku: 0.7,
              };
              setState((p) => ({
                ...p,
                circuits: balanceCircuits([...p.circuits, c], p.pj.ph),
              }));
            }}
            onUpdateCircuit={(id, patch) =>
              setState((p) => ({
                ...p,
                circuits: p.circuits.map((c) => {
                  if (c.id !== id) return c;
                  const next = { ...c, ...patch };
                  if (patch.rid) {
                    const r = p.rooms.find((x) => x.id === patch.rid);
                    if (r) next.L = roomCableLen(r, next.cat);
                  }
                  return next;
                }),
              }))
            }
            onDeleteCircuit={(id) =>
              setState((p) => ({
                ...p,
                circuits: p.circuits.filter((c) => c.id !== id),
              }))
            }
            onAutoBalance={() => {
              setState((p) => ({
                ...p,
                circuits: balanceCircuits(p.circuits, p.pj.ph),
              }));
              toast('Фазы сбалансированы', 'ok');
            }}
          />
        )}

        {tab === 'sim' && (
          <SimulatorView
            model={model}
            sim={sim}
            selectedTargetCid={simTargetCid}
            faultLevel={faultLevel}
            onSelectTargetCid={setSimTargetCid}
            onSetFaultLevel={setFaultLevel}
            onStartFault={(fault: FaultType) => {
              if (sim.tripped.size) {
                toast('Сначала сбросьте активные аварии', 'warn');
                return;
              }
              setSim((p) => ({
                ...p,
                fault,
                level: faultLevel,
                t: 0,
                heat: 0,
                running: true,
              }));
              addLog(`Запущено испытание: ${fault.toUpperCase()} ×${faultLevel}`, 'warn');
            }}
            onTestAllRcds={() => {
              const list = model.dev.filter(
                (d) => d.testable && d.state === 'on'
              );
              if (!list.length) {
                toast('Нет активных УЗО / АВДТ для теста', 'warn');
                return;
              }
              list.forEach((d, idx) => {
                window.setTimeout(() => handleTestRcd(d.id), idx * 450);
              });
            }}
            onResetFaults={() => {
              setSim((p) => ({
                ...p,
                tripped: new Set(),
                fault: null,
                running: false,
                heat: 0,
                t: 0,
                voltageOverride: null,
              }));
              setSurgeDamaged(false);
              addLog('Все аварии сброшены, питание восстановлено.', 'ok');
              toast('Аварии сброшены', 'ok');
            }}
            onPowerAllOn={() => {
              setSim((p) => ({
                ...p,
                off: new Set(),
                tripped: new Set(),
                fault: null,
                running: false,
              }));
              addLog('Подано питание на все аппараты щита.', 'ok');
            }}
            onToggleLever={handleToggleLever}
            onResetTrip={handleResetTrip}
            onClearLog={() => setSim((p) => ({ ...p, log: [] }))}
          />
        )}

        {tab === 'scheme' && <SchemeView project={state.pj} model={model} />}

        {tab === 'cables' && (
          <CablesBomView
            project={state.pj}
            model={model}
            onUpdateCabRes={(cabRes) =>
              setState((p) => ({ ...p, pj: { ...p.pj, cabRes } }))
            }
          />
        )}
      </main>

      {/* Print-Only Project Documentation Sheet */}
      <div className="hidden print:block p-6 text-black bg-white space-y-4">
        <div className="border-b-2 border-black pb-2">
          <h1 className="text-xl font-bold">{state.pj.name} · Щит ЩР-1</h1>
          <p className="text-xs">
            {state.pj.earth} · {state.pj.ph === 3 ? '3ф 400/230 В' : '1ф 230 В'} · Pразр {state.pj.P} кВт · Ввод {model.mainR} А · {(BRANDS[state.pj.brand] || {}).n}
          </p>
        </div>
        <div>
          <h2 className="font-bold text-sm mb-1">Однолинейная схема</h2>
          <div
            dangerouslySetInnerHTML={{
              __html: buildOneLineSvgString(state.pj, model).replace(
                /currentColor/g,
                '#111111'
              ),
            }}
          />
        </div>
        <div>
          <h2 className="font-bold text-sm mb-1">Спецификация оборудования (Итого: {model.grand.toLocaleString('ru-RU')} ₽)</h2>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black p-1 text-left">Артикул</th>
                <th className="border border-black p-1 text-left">Наименование</th>
                <th className="border border-black p-1 text-right">Кол.</th>
                <th className="border border-black p-1 text-right">Сумма</th>
              </tr>
            </thead>
            <tbody>
              {model.bom.map((b, i) => (
                <tr key={i}>
                  <td className="border border-black p-1">{b.art}</td>
                  <td className="border border-black p-1">{b.n}</td>
                  <td className="border border-black p-1 text-right">{b.q}</td>
                  <td className="border border-black p-1 text-right">
                    {(b.q * b.price).toLocaleString('ru-RU')} ₽
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Toast Stack */}
      <div className="no-print fixed right-4 bottom-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-lg bg-[#1A1F26] border text-xs font-medium shadow-xl ${
              t.type === 'ok'
                ? 'border-[#4FBF8B] text-[#BCEAD5]'
                : t.type === 'err'
                ? 'border-[#FF5A46] text-[#FFC2BA]'
                : t.type === 'warn'
                ? 'border-[#FFB020] text-[#FFE0A3]'
                : 'border-[#384350] text-[#EDF0F3]'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
