import {
  BRANDS,
  BRK,
  CAB,
  CAB_MAX,
  CAB_PRICE,
  labelCat,
  PALETTE_ITEMS,
} from '../data/catalog';
import type {
  AppState,
  Circuit,
  CircuitCalc,
  ComputedModel,
  ComputedWire,
  CrosscheckItem,
  PanelModule,
  Room,
  SimulationState,
} from '../types/cad';

export const nextStd = (v: number, arr: number[]): number =>
  arr.find((x) => x >= v) ?? arr[arr.length - 1];

export const iCalc = (kw: number, ph: number, cos: number): number =>
  ph === 3 ? (kw * 1000) / (Math.sqrt(3) * 400 * cos) : (kw * 1000) / (230 * cos);

export const voltDrop = (I: number, s: number, L: number, ph: number): number =>
  +((((ph === 3 ? Math.sqrt(3) : 2) * 0.0175 * L * I) / (s * (ph === 3 ? 400 : 230))) * 100).toFixed(2);

export function roomCableLen(r: Room, cat: string): number {
  const base = r.dist || 10;
  const k = cat === 'light' ? 0.3 : cat === 'socket' ? 0.45 : 0.2;
  return Math.round(base + r.perim * k + (cat === 'light' ? r.h * 2 : r.h));
}

export function circuitProtection(c: Circuit, cos: number) {
  const I = iCalc(c.kw, c.ph, cos);
  const brk = c.brk || nextStd(Math.ceil(I * 1.15), BRK.filter((b) => b >= 6));
  let cab = c.cab || CAB.find((s) => CAB_MAX[s] >= brk) || 2.5;
  if (c.cat === 'light' && cab < 1.5) cab = 1.5;
  if ((c.cat === 'socket' || c.cat === 'wet') && cab < 2.5) cab = 2.5;
  const curve: 'B' | 'C' | 'D' = c.mot ? 'D' : c.cat === 'light' ? 'B' : 'C';
  const needDiff = !!(c.wet || c.out || c.cat === 'ev' || c.cat === 'socket');
  return {
    I: +I.toFixed(1),
    brk,
    cab,
    curve,
    needDiff,
    mA: 30,
    du: voltDrop(I, cab, c.L, c.ph),
  };
}

export function balanceCircuits(circuits: Circuit[], ph: 1 | 3): Circuit[] {
  const load: Record<string, number> = { L1: 0, L2: 0, L3: 0 };
  const sorted = circuits.slice().sort((a, b) => b.kw - a.kw);
  const map = new Map<string, string>();

  for (const c of sorted) {
    if (c.ph === 3 && ph === 3) {
      map.set(c.id, '3ф');
      load.L1 += c.kw / 3;
      load.L2 += c.kw / 3;
      load.L3 += c.kw / 3;
    } else if (ph === 1) {
      map.set(c.id, 'L1');
      load.L1 += c.kw;
    } else {
      const minPhase = (['L1', 'L2', 'L3'] as const).reduce((a, b) =>
        load[a] <= load[b] ? a : b
      );
      map.set(c.id, minPhase);
      load[minPhase] += c.kw;
    }
  }

  return circuits.map((c) => ({
    ...c,
    assign: map.get(c.id) || c.assign,
  }));
}

export function computeModel(S: AppState, SIM: SimulationState): ComputedModel {
  const p = S.pj;
  const B = BRANDS[p.brand] || BRANDS.se;
  const dev: PanelModule[] = [];

  const Pinst = S.rooms.reduce(
    (s, r) => s + r.devs.reduce((a, d) => a + d.kw * d.q, 0),
    0
  );
  const Pcalc = S.rooms.length
    ? S.rooms.reduce(
        (s, r) => s + r.devs.reduce((a, d) => a + d.kw * d.q, 0) * r.ku,
        0
      )
    : p.P * p.ku;

  const Iin =
    p.ph === 3
      ? (p.P * 1000) / (Math.sqrt(3) * 400 * p.cos)
      : (p.P * 1000) / (230 * p.cos);

  const mainR = nextStd(Math.ceil(Iin * 1.1), BRK);
  const mainCab = CAB.find((s) => CAB_MAX[s] >= mainR) || 35;

  const getState = (id: string): 'on' | 'off' | 'tripped' =>
    SIM.tripped.has(id) ? 'tripped' : SIM.off.has(id) ? 'off' : 'on';

  const mk = (
    o: Omit<
      PanelModule,
      'art' | 'state' | 'energized' | 'activeLoadAmp' | 'activePowerKw'
    > & { art?: string }
  ): PanelModule => {
    const item: PanelModule = {
      ...o,
      price: Math.round(o.price * B.mult),
      art:
        o.art ||
        `${B.pref}-${o.kind.toUpperCase()}-${String(o.r).replace(/\s/g, '')}`,
      state: getState(o.id),
      energized: false,
      activeLoadAmp: 0,
      activePowerKw: 0,
    };
    dev.push(item);
    return item;
  };

  if (p.mainIn) {
    mk({
      id: 'main',
      kind: 'main',
      tag: 'QF0',
      n: 'Вводной автомат',
      mod: p.ph === 3 ? 4 : 2,
      r: `${mainR} А`,
      amp: mainR,
      poles: p.ph === 3 ? '4P' : '2P',
      ka: B.ka,
      price: mainR * 260 + 1400,
      art: `${B.pref}-${mainR}-${p.ph === 3 ? '4P' : '2P'}`,
      info: `Характеристика C, ${B.ka} кА`,
    });
  }

  if (p.opts.spd || p.entry === 'air') {
    mk({
      id: 'spd',
      kind: 'spd',
      tag: 'FV1',
      n: 'УЗИП класс II',
      mod: p.ph === 3 ? 4 : 2,
      r: '40 кА',
      amp: 40,
      poles: p.ph === 3 ? '4P' : '2P',
      price: 9800,
      info: 'Тип 2, In 20 / Imax 40 кА',
    });
  }

  if (p.opts.relay) {
    mk({
      id: 'relay',
      kind: 'relay',
      tag: 'KV1',
      n: 'Реле напряжения',
      mod: 2,
      r: '63 А',
      amp: 63,
      poles: '2P',
      price: 5400,
      info: 'Отсечка 170–250 В, авто-АПВ',
    });
  }

  if (p.opts.meter) {
    mk({
      id: 'meter',
      kind: 'meter',
      tag: 'PI1',
      n: 'Счётчик электроэнергии',
      mod: p.ph === 3 ? 4 : 3,
      r: '5(80) А',
      amp: 80,
      poles: p.ph === 3 ? '4P' : '2P',
      price: 6900,
      info: 'Класс точности 1.0, дисплей кВт·ч',
    });
  }

  const groups: Record<string, PanelModule> = {};
  const circ: CircuitCalc[] = [];
  let qi = 1;
  let qd = 1;
  let qfd = 1;

  for (const c of S.circuits) {
    const pr = circuitProtection(c, p.cos);
    circ.push({ c, pr });
    if (pr.needDiff) {
      mk({
        id: `d_${c.id}`,
        kind: 'rcbo',
        tag: `QFD${qfd++}`,
        n: `АВДТ · ${c.n}`,
        mod: c.ph === 3 ? 4 : 2,
        r: `${pr.curve}${pr.brk} / 30мА`,
        amp: pr.brk,
        ma: 30,
        ka: B.ka,
        poles: c.ph === 3 ? '4P' : '2P',
        price: pr.brk * 340 + 3200,
        info: `Тип ${c.cat === 'ev' ? 'B' : 'A'}, кривая ${pr.curve}`,
        cid: c.id,
        phase: c.assign,
        testable: true,
      });
    } else {
      const gk = `${p.ph === 3 ? `${c.assign}_` : ''}${c.cat}`;
      if (!groups[gk]) {
        const gr = nextStd(Math.max(25, Math.ceil(pr.brk * 1.6)), [25, 40, 63, 80, 100]);
        groups[gk] = mk({
          id: `g_${gk}`,
          kind: 'rcd',
          tag: `QD${qd++}`,
          n: `УЗО · ${labelCat(c.cat)} ${p.ph === 3 ? c.assign : ''}`.trim(),
          mod: p.ph === 3 ? 4 : 2,
          r: `${gr} А / 30мА`,
          amp: gr,
          ma: 30,
          poles: p.ph === 3 ? '4P' : '2P',
          price: gr * 180 + 2600,
          info: 'Тип A, 30 мА, защита группы',
          children: [],
          phase: c.assign === '3ф' ? 'L1' : c.assign,
          testable: true,
        });
      }
      const d = mk({
        id: `m_${c.id}`,
        kind: 'mcb',
        tag: `QF${qi++}`,
        n: `АВ · ${c.n}`,
        mod: c.ph === 3 ? 3 : 1,
        r: `${pr.curve}${pr.brk}`,
        amp: pr.brk,
        ka: B.ka,
        poles: c.ph === 3 ? '3P' : '1P',
        price: pr.brk * 90 + 700,
        info: `Характеристика ${pr.curve}, ${B.ka} кА`,
        cid: c.id,
        parent: groups[gk].id,
        phase: c.assign,
      });
      groups[gk].children?.push(d.id);
    }
  }

  S.extra.forEach((e, i) => {
    const t = PALETTE_ITEMS.find((x) => x.kind === e.kind) || PALETTE_ITEMS[10];
    mk({
      id: e.id,
      kind: e.kind,
      tag: e.tag || `X${i + 1}`,
      n: e.name || t.n,
      mod: e.mod ?? t.mod,
      r: e.rating || t.r,
      amp: e.amp ?? t.amp,
      poles: e.poles || t.poles,
      ma: e.ma ?? t.ma,
      price: e.price ?? t.price,
      info: 'Установлено вручную',
      testable: e.kind === 'rcd' || e.kind === 'rcbo',
    });
  });

  // Layout across DIN rails
  const cap = p.rail;
  const ids = dev.map((d) => d.id);
  const rails: string[][] = S.rails.map((r) => r.filter((id) => ids.includes(id)));
  const placed = new Set(rails.flat());

  for (const d of dev) {
    if (placed.has(d.id)) continue;
    let targetRail = rails.find(
      (rr) =>
        rr.reduce((s, id) => s + (dev.find((x) => x.id === id)?.mod || 0), 0) +
          d.mod <=
        cap
    );
    if (!targetRail) {
      targetRail = [];
      rails.push(targetRail);
    }
    targetRail.push(d.id);
    placed.add(d.id);
  }
  if (!rails.length) rails.push([]);

  // Synchronize mutated rail array back only as read snapshot by caller if needed
  const used = dev.reduce((s, d) => s + d.mod, 0);
  const rows = Math.max(rails.length, Math.ceil(Math.ceil(used * (1 + p.res / 100)) / cap));
  const sizes = [12, 24, 36, 48, 54, 72, 96, 120];
  const cabMod = sizes.find((s) => s >= rows * cap) || rows * cap;

  // Energization & Automation Logic Propagation
  const mainDev = dev.find((d) => d.id === 'main');
  const relayDev = dev.find((d) => d.kind === 'relay');
  const meterDev = dev.find((d) => d.kind === 'meter');
  const spdDev = dev.find((d) => d.kind === 'spd');
  const timerDev = dev.find((d) => d.kind === 'timer');
  const contactorDev = dev.find((d) => d.kind === 'contactor');

  const inputAlive = mainDev ? mainDev.state === 'on' : true;
  const uBus = SIM.voltageOverride ?? SIM.U;
  const relayOk = relayDev
    ? inputAlive && relayDev.state === 'on' && uBus >= 170 && uBus <= 255
    : inputAlive;
  const busEnergized = inputAlive && relayOk;

  const phaseLive = {
    L1: busEnergized,
    L2: busEnergized && p.ph === 3,
    L3: busEnergized && p.ph === 3,
  };

  if (mainDev) mainDev.energized = mainDev.state === 'on';
  if (spdDev) spdDev.energized = inputAlive && spdDev.state === 'on';
  if (relayDev) relayDev.energized = inputAlive && relayDev.state === 'on';
  if (meterDev) meterDev.energized = busEnergized && meterDev.state === 'on';

  dev
    .filter((d) => ['lamp', 'switch', 'timer'].includes(d.kind))
    .forEach((d) => {
      d.energized = busEnergized && d.state === 'on';
    });

  // Contactor closes if powered and either timer is active or manually energized
  const contactorShouldClose =
    busEnergized &&
    (!timerDev || (timerDev.energized && SIM.timerActive)) &&
    SIM.contactorClosed;
  if (contactorDev) {
    contactorDev.energized = contactorShouldClose && contactorDev.state === 'on';
  }

  // Group RCDs and RCBOs
  for (const g of Object.values(groups)) {
    g.energized = busEnergized && g.state === 'on';
  }

  let activeKw = 0;
  for (const { c, pr } of circ) {
    const d = dev.find((x) => x.cid === c.id);
    if (!d) continue;
    const parent = d.parent ? dev.find((x) => x.id === d.parent) : null;
    let upstream = busEnergized;
    if (parent) upstream = parent.energized;
    if (c.out && contactorDev) {
      upstream = upstream && contactorDev.energized;
    }
    d.energized = upstream && d.state === 'on';
    if (d.energized) {
      d.activeLoadAmp = pr.I;
      d.activePowerKw = c.kw;
      activeKw += c.kw;
    }
  }

  // Propagate total active load back to RCDs, meter, relay, main
  for (const g of Object.values(groups)) {
    const kids = (g.children || [])
      .map((id) => dev.find((x) => x.id === id))
      .filter((x): x is PanelModule => !!x);
    g.activePowerKw = +kids.reduce((s, k) => s + k.activePowerKw, 0).toFixed(2);
    g.activeLoadAmp = +kids.reduce((s, k) => s + k.activeLoadAmp, 0).toFixed(1);
  }

  const totalAmp = +iCalc(activeKw, p.ph, p.cos).toFixed(1);
  if (mainDev) {
    mainDev.activePowerKw = +activeKw.toFixed(2);
    mainDev.activeLoadAmp = mainDev.energized ? totalAmp : 0;
  }
  if (meterDev) {
    meterDev.activePowerKw = +activeKw.toFixed(2);
    meterDev.activeLoadAmp = meterDev.energized ? totalAmp : 0;
  }
  if (relayDev) {
    relayDev.activePowerKw = +activeKw.toFixed(2);
    relayDev.activeLoadAmp = relayDev.energized ? totalAmp : 0;
  }

  // Phase balance
  const load = { L1: 0, L2: 0, L3: 0 };
  for (const c of S.circuits) {
    if (c.ph === 3) {
      load.L1 += c.kw / 3;
      load.L2 += c.kw / 3;
      load.L3 += c.kw / 3;
    } else {
      const k = (c.assign as 'L1' | 'L2' | 'L3') || 'L1';
      load[k] = (load[k] || 0) + c.kw;
    }
  }
  const vals = [load.L1, load.L2, load.L3];
  const avg = vals.reduce((a, b) => a + b, 0) / 3;
  const imb =
    avg > 0
      ? +(((Math.max(...vals) - Math.min(...vals)) / avg) * 100).toFixed(1)
      : 0;

  // Build Wires (Auto + Custom - Hidden)
  const wires: ComputedWire[] = [];
  const hidden = new Set(S.hiddenAutoWires || []);
  const addWire = (w: ComputedWire) => {
    if (!hidden.has(w.id)) wires.push(w);
  };

  const chain = dev.filter((d) =>
    ['main', 'spd', 'relay', 'meter'].includes(d.kind)
  );
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i];
    const b = chain[i + 1];
    addWire({
      id: `aw_feed_${a.id}_${b.id}`,
      fromDev: a.id,
      fromPin: 'b0',
      toDev: b.id,
      toPin: 't0',
      color: 'BUS',
      sec: mainCab,
      type: 'power',
      net: 'feed',
      energized: a.energized && b.state === 'on',
      label: `Питание ${a.tag} → ${b.tag}`,
    });
  }

  const feedSource = chain[chain.length - 1] || null;
  for (const g of Object.values(groups)) {
    if (feedSource) {
      const col = (g.phase === 'L2' || g.phase === 'L3' ? g.phase : 'L1') as
        | 'L1'
        | 'L2'
        | 'L3';
      addWire({
        id: `aw_grp_${g.id}`,
        fromDev: feedSource.id,
        fromPin: 'b0',
        toDev: g.id,
        toPin: 't0',
        color: col,
        sec: mainR <= 32 ? 4 : mainR <= 63 ? 10 : 16,
        type: 'power',
        net: g.id,
        energized: feedSource.energized && g.energized,
        label: `${feedSource.tag} → ${g.tag}`,
      });
    }
    const kids = (g.children || [])
      .map((id) => dev.find((x) => x.id === id))
      .filter((x): x is PanelModule => !!x);
    for (const k of kids) {
      addWire({
        id: `aw_comb_${g.id}_${k.id}`,
        fromDev: g.id,
        fromPin: 'b0',
        toDev: k.id,
        toPin: 't0',
        color: 'BUS',
        sec: 10,
        type: 'power',
        net: g.id,
        energized: g.energized,
        label: `Шина ${g.tag} → ${k.tag}`,
      });
    }
  }

  // Feed RCBOs & Extras from feedSource
  if (feedSource) {
    dev
      .filter((d) => ['rcbo', 'lamp', 'timer', 'switch', 'contactor'].includes(d.kind))
      .forEach((d) => {
        const col = (d.phase === 'L2' || d.phase === 'L3' ? d.phase : d.kind === 'lamp' ? 'L1' : 'L1') as
          | 'L1'
          | 'L2'
          | 'L3';
        addWire({
          id: `aw_sup_${d.id}`,
          fromDev: feedSource.id,
          fromPin: 'b0',
          toDev: d.id,
          toPin: 't0',
          color: col,
          sec: d.kind === 'rcbo' ? 6 : 1.5,
          type: 'power',
          net: d.id,
          energized: feedSource.energized && d.energized,
          label: `Питание ${d.tag}`,
        });
      });
  }

  // Outgoing circuit wires (Phase + N + PE)
  for (const { c, pr } of circ) {
    const d = dev.find((x) => x.cid === c.id);
    if (!d) continue;
    const col = (c.ph === 3 ? 'L3' : c.assign === 'L2' || c.assign === 'L3' ? c.assign : 'L1') as
      | 'L1'
      | 'L2'
      | 'L3';
    addWire({
      id: `aw_out_p_${d.id}`,
      fromDev: d.id,
      fromPin: 'b0',
      toDev: 'out',
      toPin: d.id,
      color: col,
      sec: pr.cab,
      type: 'out',
      net: d.id,
      energized: d.energized,
      label: `${d.tag} фаза → ${c.n}`,
    });
    addWire({
      id: `aw_out_n_${d.id}`,
      fromDev: d.id,
      fromPin: 'b1',
      toDev: 'busN',
      toPin: d.id,
      color: 'N',
      sec: pr.cab,
      type: 'bus',
      net: d.id,
      energized: d.energized,
      label: `${d.tag} ноль → Шина N`,
    });
    addWire({
      id: `aw_out_pe_${d.id}`,
      fromDev: 'busPE',
      fromPin: d.id,
      toDev: 'out',
      toPin: `${d.id}_pe`,
      color: 'PE',
      sec: pr.cab,
      type: 'bus',
      net: d.id,
      energized: false,
      label: `PE → ${c.n}`,
    });
  }

  // Custom user wires
  for (const cw of S.customWires) {
    const fd = dev.find((x) => x.id === cw.fromDev);
    const td = dev.find((x) => x.id === cw.toDev);
    const en =
      (fd ? fd.energized : busEnergized) || (td ? td.energized : false);
    wires.push({
      id: cw.id,
      fromDev: cw.fromDev,
      fromPin: cw.fromPin,
      toDev: cw.toDev,
      toPin: cw.toPin,
      color: cw.color,
      sec: cw.sec,
      type: cw.color === 'CTRL' ? 'ctrl' : 'power',
      net: cw.fromDev,
      energized: en,
      custom: true,
      label: cw.label || `Провод ${fd?.tag || cw.fromDev} → ${td?.tag || cw.toDev}`,
    });
  }

  // Cables
  const reserve = 1 + p.cabRes / 100;
  const cabJ = circ.map(({ c, pr }) => {
    const r = c.rid ? S.rooms.find((x) => x.id === c.rid) : null;
    const way = r ? r.wire : c.out ? 'ground' : 'hidden';
    const cores = c.ph === 3 ? 5 : 3;
    const mark = `ВВГнг(А)-LS ${cores}×${pr.cab}`;
    const len = Math.round(c.L * reserve);
    const pipe =
      way === 'ground'
        ? 'ПНД ⌀25'
        : way === 'tray'
        ? 'лоток 50×25'
        : way === 'open'
        ? 'кабель-канал'
        : 'гофра ⌀20';
    const price = CAB_PRICE[pr.cab] * (cores === 5 ? 1.62 : 1);
    return {
      tag: dev.find((d) => d.cid === c.id)?.tag || '—',
      cid: c.id,
      n: c.n,
      room: r ? r.name : '—',
      mark,
      sec: pr.cab,
      cores,
      L: c.L,
      len,
      way,
      pipe,
      du: pr.du,
      price,
      cost: Math.round(len * price),
    };
  });

  const aggC: Record<string, { mark: string; len: number; price: number }> = {};
  for (const j of cabJ) {
    if (!aggC[j.mark]) aggC[j.mark] = { mark: j.mark, len: 0, price: j.price };
    aggC[j.mark].len += j.len;
  }
  const cableTotal = cabJ.reduce((s, j) => s + j.len, 0);
  const cableCost = cabJ.reduce((s, j) => s + j.cost, 0);
  const pipeTotal = cabJ
    .filter((j) => !j.pipe.includes('лоток'))
    .reduce((s, j) => s + j.len, 0);

  // Crosscheck
  const ck: CrosscheckItem[] = [];
  ck.push({
    s: 'ok',
    t: `Ток ввода ${Iin.toFixed(1)} А → ${mainR} А, питающий кабель ${mainCab} мм² Cu.`,
  });
  if (Pinst > p.P) {
    ck.push({
      s: 'warn',
      t: `Установленная мощность ${Pinst.toFixed(1)} кВт > разрешённой ${p.P} кВт (с Ku: ${Pcalc.toFixed(1)} кВт).`,
    });
  }
  if (p.entry === 'air' && !dev.some((d) => d.kind === 'spd')) {
    ck.push({
      s: 'err',
      t: 'Воздушный ввод без УЗИП — добавьте защиту от импульсных перенапряжений.',
    });
  }
  if (p.ph === 3 && imb > 15) {
    ck.push({
      s: 'warn',
      t: `Перекос фаз ${imb}% > 15%. Выполните авто-балансировку.`,
    });
  } else if (p.ph === 3 && S.circuits.length) {
    ck.push({ s: 'ok', t: `Перекос фаз ${imb}% — в допустимых пределах.` });
  }
  for (const { c, pr } of circ) {
    const lim = c.cat === 'light' ? 3 : 5;
    if (pr.du > lim) {
      ck.push({
        s: 'err',
        t: `${c.n}: потеря напряжения ΔU ${pr.du}% > ${lim}%. Увеличьте сечение кабеля.`,
      });
    }
    if (CAB_MAX[pr.cab] < pr.brk) {
      ck.push({
        s: 'err',
        t: `${c.n}: АВ ${pr.brk} А превышает допустимый ток кабеля ${pr.cab} мм² (${CAB_MAX[pr.cab]} А).`,
      });
    }
  }
  if (p.earth === 'TT' && !dev.some((d) => d.kind === 'rcd' || d.kind === 'rcbo')) {
    ck.push({ s: 'err', t: 'Система TT требует обязательной дифзащиты УЗО/АВДТ.' });
  }
  if (used > rows * cap) {
    ck.push({
      s: 'err',
      t: `Превышена вместимость щита: ${used} мод. при ${rows * cap} доступных.`,
    });
  }
  const maxGr = Math.max(0, ...circ.map((x) => x.pr.brk));
  if (p.mainIn && circ.length && mainR / maxGr < 1.6) {
    ck.push({
      s: 'warn',
      t: `Селективность ввод/группа недостаточна (${mainR}/${maxGr} А).`,
    });
  } else if (circ.length) {
    ck.push({ s: 'ok', t: `Селективность соблюдена: ввод ${mainR} А → макс. группа ${maxGr} А.` });
  }
  if (SIM.tripped.size) {
    ck.push({
      s: 'err',
      t: `В симуляции ${SIM.tripped.size} аппарат(ов) в аварийном отключении.`,
    });
  }

  // BOM
  const aggBom: Record<
    string,
    { art: string; n: string; q: number; price: number; brand: string }
  > = {};
  for (const d of dev) {
    if (d.kind === 'blank') continue;
    const k = `${d.art}|${d.r}`;
    if (!aggBom[k]) {
      aggBom[k] = {
        art: d.art,
        n: `${d.n.replace(/ · .*/, '')} ${d.r}`,
        q: 0,
        price: d.price,
        brand: B.n,
      };
    }
    aggBom[k].q++;
  }
  const bom = Object.values(aggBom);
  const wSec = mainR <= 32 ? 4 : mainR <= 63 ? 10 : 16;
  bom.push(
    {
      art: `CORP-${cabMod}-${p.ip}`,
      n: `Корпус распределительный ${cabMod} мод. ${p.ip}`,
      q: 1,
      price: cabMod * 260 + 2200,
      brand: '—',
    },
    { art: 'DIN-35', n: 'DIN-рейка 35 мм оцинкованная', q: rows, price: 340, brand: '—' },
    {
      art: 'BUS-N',
      n: 'Шина нулевая N на дин-изоляторах',
      q: Math.max(1, Math.ceil(circ.length / 12)),
      price: 520,
      brand: '—',
    },
    { art: 'BUS-PE', n: 'Шина заземления PE латунная', q: 1, price: 460, brand: '—' },
    {
      art: `COMB-${p.ph === 3 ? '4P' : '2P'}`,
      n: `Соединительная гребёнка ${p.ph === 3 ? '4P' : '2P'}`,
      q: rows,
      price: p.ph === 3 ? 1980 : 1180,
      brand: B.n,
    },
    {
      art: `PUGV-${wSec}`,
      n: `Провод монтажный ПуГВ 1×${wSec} мм² (м)`,
      q: Math.max(4, rows * 3),
      price: wSec * 22,
      brand: '—',
    },
    {
      art: `NSHVI-${wSec}`,
      n: `Наконечник втулочный НШВИ ${wSec}`,
      q: dev.length * 2,
      price: 9,
      brand: '—',
    }
  );
  const bomTotal = bom.reduce((s, b) => s + b.q * b.price, 0);
  const work = Math.round(dev.length * 680 + cableTotal * 95 + S.rooms.length * 420);
  const commission = Math.round((bomTotal + cableCost) * 0.08);

  return {
    Iin,
    mainR,
    mainCab,
    dev,
    groups: Object.values(groups),
    circ,
    used,
    rows,
    cabMod,
    load,
    imb,
    ck,
    bom,
    bomTotal,
    cap,
    wSec,
    Pinst,
    Pcalc,
    activeKw: +activeKw.toFixed(2),
    cabJ,
    aggC: Object.values(aggC),
    cableTotal,
    cableCost,
    pipeTotal,
    work,
    commission,
    grand: bomTotal + cableCost + work + commission,
    wires,
    phaseLive,
  };
}
