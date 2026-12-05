export type DeviceKind =
  | 'main'
  | 'mcb'
  | 'rcd'
  | 'rcbo'
  | 'spd'
  | 'relay'
  | 'meter'
  | 'lamp'
  | 'blank'
  | 'switch'
  | 'contactor'
  | 'timer';

export type WireNetColor = 'L1' | 'L2' | 'L3' | 'N' | 'PE' | 'BUS' | 'CTRL';
export type ViewTab = 'panel' | 'object' | 'circuits' | 'sim' | 'scheme' | 'cables';
export type ViewportMode = '2d' | 'iso';
export type EditorTool = 'select' | 'wire' | 'unwire';
export type FaultType = 'sc' | 'leak' | 'over' | 'nbreak' | 'arc' | 'surge';

export interface ProjectConfig {
  name: string;
  type: 'house' | 'flat' | 'comm' | 'ind';
  ph: 1 | 3;
  earth: 'TN-S' | 'TN-C-S' | 'TT';
  entry: 'cable' | 'air';
  P: number;
  cos: number;
  ku: number;
  ip: 'IP31' | 'IP54' | 'IP65';
  rail: 12 | 18 | 24;
  brand: string;
  res: number;
  mainIn: boolean;
  opts: {
    spd: boolean;
    relay: boolean;
    meter: boolean;
  };
  cabRes: number;
}

export interface Floor {
  id: string;
  name: string;
  level: number;
}

export interface ConsumerDevice {
  n: string;
  kw: number;
  q: number;
  ph: 1 | 3;
  cat: string;
  mot: boolean;
}

export interface Room {
  id: string;
  fid: string;
  name: string;
  type: string;
  area: number;
  perim: number;
  h: number;
  dist: number;
  wire: string;
  wet: number;
  ku: number;
  devs: ConsumerDevice[];
}

export interface Circuit {
  id: string;
  n: string;
  rid: string | null;
  kw: number;
  ph: 1 | 3;
  cat: string;
  wet: boolean;
  out: boolean;
  mot: boolean;
  L: number;
  assign: string;
  brk: number | null;
  cab: number | null;
  ku: number;
}

export interface ExtraModule {
  id: string;
  kind: DeviceKind;
  tag: string;
  name?: string;
  rating?: string;
  mod?: number;
  amp?: number;
  price?: number;
  poles?: string;
  ma?: number;
}

export interface CustomWire {
  id: string;
  fromDev: string;
  fromPin: string; // e.g. 'b0', 't1', 'busN', 'busPE'
  toDev: string;
  toPin: string;
  color: WireNetColor;
  sec: number;
  label?: string;
}

export interface ComputedWire {
  id: string;
  fromDev: string;
  fromPin: string;
  toDev: string;
  toPin: string;
  color: WireNetColor;
  sec: number;
  type: 'power' | 'out' | 'bus' | 'ctrl';
  net: string;
  energized: boolean;
  custom?: boolean;
  label?: string;
}

export interface PanelModule {
  id: string;
  kind: DeviceKind;
  tag: string;
  n: string;
  mod: number;
  r: string;
  amp: number;
  poles?: string;
  ka?: number;
  ma?: number;
  price: number;
  art: string;
  info: string;
  cid?: string;
  parent?: string;
  children?: string[];
  phase?: string;
  testable?: boolean;
  state: 'on' | 'off' | 'tripped';
  energized: boolean;
  activeLoadAmp: number;
  activePowerKw: number;
  custom?: boolean;
}

export interface CircuitCalc {
  c: Circuit;
  pr: {
    I: number;
    brk: number;
    cab: number;
    curve: 'B' | 'C' | 'D';
    needDiff: boolean;
    mA: number;
    du: number;
  };
}

export interface CrosscheckItem {
  s: 'ok' | 'warn' | 'err';
  t: string;
}

export interface CableJournalRow {
  tag: string;
  cid: string;
  n: string;
  room: string;
  mark: string;
  sec: number;
  cores: number;
  L: number;
  len: number;
  way: string;
  pipe: string;
  du: number;
  price: number;
  cost: number;
}

export interface BomRow {
  art: string;
  n: string;
  q: number;
  price: number;
  brand: string;
}

export interface ComputedModel {
  Iin: number;
  mainR: number;
  mainCab: number;
  dev: PanelModule[];
  groups: PanelModule[];
  circ: CircuitCalc[];
  used: number;
  rows: number;
  cabMod: number;
  load: { L1: number; L2: number; L3: number };
  imb: number;
  ck: CrosscheckItem[];
  bom: BomRow[];
  bomTotal: number;
  cap: number;
  wSec: number;
  Pinst: number;
  Pcalc: number;
  activeKw: number;
  cabJ: CableJournalRow[];
  aggC: { mark: string; len: number; price: number }[];
  cableTotal: number;
  cableCost: number;
  pipeTotal: number;
  work: number;
  commission: number;
  grand: number;
  wires: ComputedWire[];
  phaseLive: { L1: boolean; L2: boolean; L3: boolean };
}

export interface SimLogEntry {
  id: string;
  t: string;
  msg: string;
  type: 'ok' | 'warn' | 'err' | 'info';
}

export interface SimulationState {
  running: boolean;
  fault: FaultType | null;
  target: string | null;
  level: number;
  t: number;
  I: number;
  leak: number;
  heat: number;
  U: number;
  voltageOverride: number | null;
  timerActive: boolean;
  contactorClosed: boolean;
  energyKwh: number;
  tripped: Set<string>;
  off: Set<string>;
  log: SimLogEntry[];
}

export type StickerCategory = 'brand' | 'consumer' | 'special';

export type StickerIconId =
  | 'lamp'
  | 'plug'
  | 'flame'
  | 'snowflake'
  | 'droplets'
  | 'car'
  | 'wifi'
  | 'shield'
  | 'zap'
  | 'fan'
  | 'lock'
  | 'award'
  | 'earth'
  | 'kitchen'
  | 'gate'
  | 'cpu';

export interface StickerTemplate {
  id: string;
  category: StickerCategory;
  title: string;
  subtitle?: string;
  icon: StickerIconId;
  color: string;
  bg: string;
  brandKey?: string;
  shape?: 'badge' | 'hazard' | 'plaque' | 'round';
  custom?: boolean;
}

export interface PlacedSticker {
  id: string;
  templateId: string;
  category: StickerCategory;
  title: string;
  subtitle?: string;
  icon: StickerIconId;
  color: string;
  bg: string;
  brandKey?: string;
  shape?: 'badge' | 'hazard' | 'plaque' | 'round';
  x: number;
  y: number;
  scale: number;
  onCover?: boolean;
}

export interface AppState {
  pj: ProjectConfig;
  floors: Floor[];
  rooms: Room[];
  circuits: Circuit[];
  rails: string[][];
  extra: ExtraModule[];
  customWires: CustomWire[];
  hiddenAutoWires: string[];
  placedStickers: PlacedSticker[];
  customStickers: StickerTemplate[];
}
