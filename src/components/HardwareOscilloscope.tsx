import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
  Zap,
  Crosshair,
} from 'lucide-react';
import type { ComputedModel, FaultType, SimulationState } from '../types/cad';

interface HardwareOscilloscopeProps {
  model: ComputedModel;
  sim: SimulationState;
  selectedTargetCid: string;
  faultLevel: number;
  compact?: boolean;
  onSelectTargetCid: (cid: string) => void;
  onSetFaultLevel: (lvl: number) => void;
  onStartFault: (fault: FaultType) => void;
  onTestAllRcds: () => void;
  onResetFaults: () => void;
  onClose?: () => void;
}

const TEST_BUTTONS: {
  id: FaultType;
  label: string;
  sub: string;
  led: string;
}[] = [
  { id: 'sc', label: 'КЗ L–N', sub: '10×Iн', led: '#FF5A46' },
  { id: 'leak', label: 'УТЕЧКА', sub: '≥30 мА', led: '#FFB020' },
  { id: 'over', label: 'ПЕРЕГРУЗ', sub: '1.45×Iн', led: '#FFA05C' },
  { id: 'nbreak', label: 'ОБРЫВ N', sub: '>255 В', led: '#B98CFF' },
  { id: 'arc', label: 'ДУГА AFDD', sub: 'искрение', led: '#6FA8FF' },
  { id: 'surge', label: 'ИМПУЛЬС', sub: '8/20 мкс', led: '#FFB020' },
];

export const HardwareOscilloscope: React.FC<HardwareOscilloscopeProps> = ({
  model,
  sim,
  selectedTargetCid,
  faultLevel,
  compact = false,
  onSelectTargetCid,
  onSetFaultLevel,
  onStartFault,
  onTestAllRcds,
  onResetFaults,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [timeDivMs, setTimeDivMs] = useState<5 | 10 | 20 | 50>(20);
  const [ampDiv, setAmpDiv] = useState<10 | 25 | 50 | 100>(25);
  const [ch1On, setCh1On] = useState(true); // Current (A)
  const [ch2On, setCh2On] = useState(true); // Voltage (V)
  const [ch3On, setCh3On] = useState(true); // Leakage (mA)
  const [paused, setPaused] = useState(false);
  const [singleShot, setSingleShot] = useState(false);
  const [trigLevel, setTrigLevel] = useState(20); // A

  const frozenWaveRef = useRef<{
    iWave: number[];
    uWave: number[];
    lWave: number[];
    peakI: number;
    rmsI: number;
    rmsU: number;
  } | null>(null);

  const targetCalc =
    model.circ.find((x) => x.c.id === selectedTargetCid) || model.circ[0];
  const targetDev = targetCalc
    ? model.dev.find((d) => d.cid === targetCalc.c.id)
    : null;
  const Inom = targetCalc ? targetCalc.pr.brk : 16;

  // Auto-freeze on trip if SINGLE mode is armed
  useEffect(() => {
    if (singleShot && sim.tripped.size > 0 && !paused) {
      setPaused(true);
    }
  }, [singleShot, sim.tripped.size, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;
    let last = performance.now();

    const screenH = compact ? 185 : 220;

    const renderFrame = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (!paused) {
        phase += dt * (0.008 * (20 / timeDivMs));
      }

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      if (w > 0 && canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(screenH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Phosphor dark green/slate CRT screen background
      ctx.fillStyle = '#070D0B';
      ctx.fillRect(0, 0, w, screenH);

      // Graticule Grid (10x8 divisions)
      ctx.strokeStyle = '#12261E';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 10; i++) {
        const x = (i * w) / 10;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, screenH);
        ctx.stroke();
      }
      for (let j = 0; j <= 8; j++) {
        const y = (j * screenH) / 8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Center axes with tick marks
      ctx.strokeStyle = '#1F4234';
      ctx.beginPath();
      ctx.moveTo(0, screenH / 2);
      ctx.lineTo(w, screenH / 2);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, screenH);
      ctx.stroke();

      // Generate or reuse frozen waveforms
      let data = frozenWaveRef.current;
      if (!paused || !data) {
        const isLineLive = targetDev ? targetDev.energized : true;
        const baseI = isLineLive ? (sim.I || (targetCalc ? targetCalc.pr.I : 0)) : 0;
        const busU = sim.voltageOverride ?? sim.U;
        const baseU = isLineLive ? busU : sim.fault === 'nbreak' ? busU : 0;
        const ampI = baseI * Math.SQRT2;
        const ampU = baseU * Math.SQRT2;
        const cycles = (timeDivMs * 10) / 20; // 50Hz -> 20ms period

        const iWave: number[] = [];
        const uWave: number[] = [];
        const lWave: number[] = [];

        const pts = 220;
        for (let i = 0; i < pts; i++) {
          const t = (i / pts) * Math.PI * 2 * cycles + phase;
          let iv = Math.sin(t) * ampI;
          let uv = Math.sin(t) * ampU;
          let lv = Math.sin(t + 0.4) * sim.leak;

          if (sim.fault === 'arc' && isLineLive) {
            iv += (Math.sin(t * 7) * 0.42 + (Math.random() - 0.5) * 0.65) * Math.max(4, ampI);
          }
          if (sim.fault === 'surge' && i > 75 && i < 95) {
            const spike = Math.exp(-(i - 75) / 4);
            iv += Math.max(30, ampI) * 2.4 * spike;
            uv += 320 * spike;
          }
          if (sim.tripped.size && sim.fault) {
            const decay = Math.max(0, 1 - sim.t / 240);
            iv *= decay;
            uv *= decay;
          }
          iWave.push(iv);
          uWave.push(uv);
          lWave.push(lv);
        }

        const peakI = Math.max(0, ...iWave.map((v) => Math.abs(v)));
        data = {
          iWave,
          uWave,
          lWave,
          peakI,
          rmsI: baseI,
          rmsU: baseU,
        };
        frozenWaveRef.current = data;
      }

      const pxPerDivY = screenH / 8;
      const scaleI = pxPerDivY / ampDiv;
      const scaleU = pxPerDivY / 120; // 120V/div
      const scaleL = pxPerDivY / 30; // 30mA/div

      // Trigger Level Marker Line
      const trigY = screenH / 2 - trigLevel * scaleI;
      if (trigY > 4 && trigY < screenH - 4) {
        ctx.strokeStyle = 'rgba(255, 107, 44, 0.45)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, trigY);
        ctx.lineTo(w, trigY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // CH2: Voltage (Cyan)
      if (ch2On) {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        data.uWave.forEach((v, i) => {
          const x = (i / (data!.uWave.length - 1)) * w;
          const y = screenH / 2 - v * scaleU;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      // CH3: Leakage mA (Amber)
      if (ch3On && sim.leak > 0) {
        ctx.strokeStyle = '#FFB020';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        data.lWave.forEach((v, i) => {
          const x = (i / (data!.lWave.length - 1)) * w;
          const y = screenH / 2 - v * scaleL;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      // CH1: Current (Phosphor Gold / Safety Orange)
      if (ch1On) {
        ctx.strokeStyle = sim.fault === 'sc' ? '#FF5A46' : '#FACC15';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        data.iWave.forEach((v, i) => {
          const x = (i / (data!.iWave.length - 1)) * w;
          const y = screenH / 2 - v * scaleI;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      // On-Screen Telemetry Overlay
      ctx.font = '600 10.5px JetBrains Mono, monospace';
      ctx.fillStyle = paused ? '#FF5A46' : '#4FBF8B';
      ctx.fillText(paused ? 'STOP (HOLD)' : singleShot ? 'WAIT TRIG' : 'RUN · TRIG AUTO', 10, 16);

      ctx.fillStyle = '#9BA4AE';
      ctx.fillText(`M ${timeDivMs}ms/div`, 125, 16);

      ctx.fillStyle = '#FACC15';
      ctx.fillText(`CH1 ${ampDiv}A/div  I=${data.rmsI.toFixed(1)}A (pk ${Math.round(data.peakI)}A)`, 10, screenH - 10);

      if (ch2On) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(`CH2 120V/div  U=${Math.round(data.rmsU)}V`, w - 210, screenH - 10);
      }

      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [
    paused,
    singleShot,
    timeDivMs,
    ampDiv,
    ch1On,
    ch2On,
    ch3On,
    trigLevel,
    sim.I,
    sim.U,
    sim.voltageOverride,
    sim.leak,
    sim.fault,
    sim.t,
    sim.tripped.size,
    targetCalc,
    targetDev,
    compact,
  ]);

  const handleAutoScale = () => {
    const iCur = sim.I || (targetCalc ? targetCalc.pr.I : 16);
    if (iCur > 80) setAmpDiv(100);
    else if (iCur > 35) setAmpDiv(50);
    else if (iCur > 14) setAmpDiv(25);
    else setAmpDiv(10);
    setTimeDivMs(20);
  };

  return (
    <div className="relative rounded-2xl bg-gradient-to-b from-[#232830] to-[#171B20] border-2 border-[#343C47] shadow-2xl overflow-hidden select-none">
      {/* Brushed Aluminum Instrument Top Bezel */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#1C2127] border-b border-[#2F3742]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3A434F] border border-[#111418]" />
            <Activity className="w-4 h-4 text-[#FF6B2C]" />
            <span className="text-xs font-display font-bold tracking-wider uppercase text-[#EDF0F3]">
              DSO-402M · Аппаратный осциллограф и стенд испытаний
            </span>
          </div>
          <span className="text-xs font-mono text-[#7A8490]">
            Щуп: {targetDev?.tag || 'QF'} ({Inom}А)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedTargetCid}
            onChange={(e) => onSelectTargetCid(e.target.value)}
            className="px-2.5 py-1 rounded bg-[#111418] border border-[#323A45] text-xs font-mono text-[#EDF0F3]"
          >
            {model.circ.map(({ c, pr }) => {
              const d = model.dev.find((x) => x.cid === c.id);
              return (
                <option key={c.id} value={c.id}>
                  {d?.tag || '—'} · {c.n} ({pr.curve}
                  {pr.brk})
                </option>
              );
            })}
          </select>

          <select
            value={faultLevel}
            onChange={(e) => onSetFaultLevel(Number(e.target.value))}
            className="px-2 py-1 rounded bg-[#111418] border border-[#323A45] text-xs font-mono text-[#FFA05C]"
            title="Кратность аварии"
          >
            <option value={1}>×1 порог</option>
            <option value={3}>×3 штат</option>
            <option value={10}>×10 авар</option>
          </select>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#15191E] hover:bg-[#2A313A] border border-[#323A45] text-[#9BA4AE] hover:text-white"
              title="Свернуть осциллограф"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Hardware Chassis Body: Left Screen + Right Physical Knobs & Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-4 p-4">
        {/* Left: Recessed CRT/OLED Screen + Channel & Sweep Controls */}
        <div className="flex flex-col gap-3">
          {/* Recessed Bezel */}
          <div className="p-2 rounded-xl bg-[#0B0E11] border-2 border-[#2D3540] shadow-inner">
            <canvas
              ref={canvasRef}
              className="w-full block rounded-md"
              style={{ height: compact ? 185 : 220 }}
            />
          </div>

          {/* Bottom Screen Hardware Soft-Keys */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            {/* Channel Illuminated Pushbuttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCh1On((v) => !v)}
                className={`px-2.5 py-1.5 rounded border text-[11px] font-mono font-bold transition-all shadow-sm ${
                  ch1On
                    ? 'bg-[#FACC15]/20 border-[#FACC15] text-[#FACC15]'
                    : 'bg-[#14181D] border-[#2C333C] text-[#6B7480]'
                }`}
              >
                CH1 I(А)
              </button>
              <button
                type="button"
                onClick={() => setCh2On((v) => !v)}
                className={`px-2.5 py-1.5 rounded border text-[11px] font-mono font-bold transition-all shadow-sm ${
                  ch2On
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]'
                    : 'bg-[#14181D] border-[#2C333C] text-[#6B7480]'
                }`}
              >
                CH2 U(В)
              </button>
              <button
                type="button"
                onClick={() => setCh3On((v) => !v)}
                className={`px-2.5 py-1.5 rounded border text-[11px] font-mono font-bold transition-all shadow-sm ${
                  ch3On
                    ? 'bg-[#FFB020]/20 border-[#FFB020] text-[#FFB020]'
                    : 'bg-[#14181D] border-[#2C333C] text-[#6B7480]'
                }`}
              >
                CH3 ΔI(мА)
              </button>
            </div>

            {/* Acquisition Pushbuttons: RUN/STOP, SINGLE, AUTO */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono font-bold transition-all ${
                  paused
                    ? 'bg-[#FF5A46]/25 border-[#FF5A46] text-[#FF7563]'
                    : 'bg-[#4FBF8B]/20 border-[#4FBF8B] text-[#4FBF8B]'
                }`}
              >
                {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                {paused ? 'STOP' : 'RUN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSingleShot((s) => !s);
                  setPaused(false);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-[11px] font-mono font-bold transition-all ${
                  singleShot
                    ? 'bg-[#FF6B2C]/20 border-[#FF6B2C] text-[#FFA05C]'
                    : 'bg-[#14181D] border-[#2C333C] text-[#9BA4AE]'
                }`}
              >
                <Crosshair className="w-3 h-3" />
                SINGLE
              </button>
              <button
                type="button"
                onClick={handleAutoScale}
                className="px-2.5 py-1.5 rounded border border-[#323A45] bg-[#1A2027] hover:border-[#FF6B2C] text-[11px] font-mono font-bold text-[#EDF0F3]"
              >
                AUTO
              </button>
            </div>
          </div>
        </div>

        {/* Right: Physical Rotary Controls + Hardware Fault Test Panel */}
        <div className="flex flex-col justify-between gap-3 bg-[#14181D] border border-[#2A313A] rounded-xl p-3.5">
          {/* Rotary Knob Banks (Timebase, Scale, Trigger) */}
          <div className="grid grid-cols-3 gap-2.5 pb-3 border-b border-[#252C35]">
            {/* TIME/DIV */}
            <div className="bg-[#1A1F26] border border-[#2D3540] rounded-lg p-2 text-center">
              <div className="text-[10px] font-mono uppercase text-[#7A8490] mb-1.5">
                TIME / DIV
              </div>
              <div className="grid grid-cols-2 gap-1">
                {([5, 10, 20, 50] as const).map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => setTimeDivMs(ms)}
                    className={`py-1 rounded text-[10px] font-mono font-semibold border ${
                      timeDivMs === ms
                        ? 'bg-[#FF6B2C] border-[#FF6B2C] text-[#111418]'
                        : 'bg-[#12161B] border-[#282F38] text-[#9BA4AE]'
                    }`}
                  >
                    {ms}мc
                  </button>
                ))}
              </div>
            </div>

            {/* SCALE A/DIV */}
            <div className="bg-[#1A1F26] border border-[#2D3540] rounded-lg p-2 text-center">
              <div className="text-[10px] font-mono uppercase text-[#7A8490] mb-1.5">
                CH1 A / DIV
              </div>
              <div className="grid grid-cols-2 gap-1">
                {([10, 25, 50, 100] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAmpDiv(a)}
                    className={`py-1 rounded text-[10px] font-mono font-semibold border ${
                      ampDiv === a
                        ? 'bg-[#FACC15] border-[#FACC15] text-[#111418]'
                        : 'bg-[#12161B] border-[#282F38] text-[#9BA4AE]'
                    }`}
                  >
                    {a}А
                  </button>
                ))}
              </div>
            </div>

            {/* TRIGGER LEVEL */}
            <div className="bg-[#1A1F26] border border-[#2D3540] rounded-lg p-2 flex flex-col justify-between">
              <div className="text-[10px] font-mono uppercase text-[#7A8490] text-center">
                TRIG LVL
              </div>
              <div className="text-center font-mono text-xs font-bold text-[#FF6B2C]">
                {trigLevel} А
              </div>
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                value={trigLevel}
                onChange={(e) => setTrigLevel(Number(e.target.value))}
                className="w-full accent-[#FF6B2C]"
              />
            </div>
          </div>

          {/* Hardware Testing Pushbuttons Matrix */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#9BA4AE]">
                <Zap className="w-3.5 h-3.5 text-[#FF6B2C]" />
                Аппаратные кнопки тестирования
              </span>
              <span className="text-[10px] font-mono text-[#7A8490]">
                {sim.running ? 'ИСПЫТАНИЕ...' : 'ГОТОВ'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {TEST_BUTTONS.map((btn) => {
                const active = sim.fault === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      setPaused(false);
                      onStartFault(btn.id);
                    }}
                    className={`relative flex flex-col items-start p-2 rounded-lg border-2 text-left transition-all active:translate-y-0.5 ${
                      active
                        ? 'bg-[#2A1919] border-[#FF5A46] shadow-[0_0_12px_rgba(255,90,70,0.35)]'
                        : 'bg-[#1D2229] hover:bg-[#242B34] border-[#323A45] hover:border-[#FF6B2C]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-0.5">
                      <span className="text-[10.5px] font-mono font-bold text-[#EDF0F3]">
                        {btn.label}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor: active ? btn.led : '#2C333D',
                          boxShadow: active ? `0 0 6px ${btn.led}` : 'none',
                        }}
                      />
                    </div>
                    <span className="text-[9.5px] font-mono text-[#8C96A2]">
                      {btn.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Hardware Action Bar: TEST RCDs & RESET */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                onTestAllRcds();
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#162921] hover:bg-[#1D382C] border-2 border-[#2D624B] text-xs font-mono font-bold text-[#4FBF8B] active:translate-y-0.5 transition-all"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              ТЕСТ УЗО / АВДТ
            </button>
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                onResetFaults();
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#242931] hover:bg-[#2D343F] border-2 border-[#3A434F] text-xs font-mono font-bold text-[#EDF0F3] active:translate-y-0.5 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#FF6B2C]" />
              СБРОС / ВЗВОД
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
