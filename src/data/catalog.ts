import type {
  AppState,
  DeviceKind,
  StickerIconId,
  StickerTemplate,
  WireNetColor,
} from '../types/cad';

export const BRK = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
export const CAB = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95];
export const CAB_MAX: Record<number, number> = {
  1.5: 16,
  2.5: 25,
  4: 32,
  6: 40,
  10: 50,
  16: 63,
  25: 80,
  35: 100,
  50: 125,
  70: 160,
  95: 200,
};
export const CAB_PRICE: Record<number, number> = {
  1.5: 38,
  2.5: 58,
  4: 88,
  6: 126,
  10: 210,
  16: 330,
  25: 520,
  35: 720,
  50: 980,
  70: 1380,
  95: 1850,
};

export const WIRE_COLORS: Record<WireNetColor, { hex: string; name: string }> = {
  L1: { hex: '#A46B38', name: 'L1 коричневый' },
  L2: { hex: '#2B3036', name: 'L2 чёрный' },
  L3: { hex: '#949CA6', name: 'L3 серый' },
  N: { hex: '#3B82F6', name: 'N синий' },
  PE: { hex: '#9ACD32', name: 'PE жёлто-зелёный' },
  BUS: { hex: '#FF6B2C', name: 'Шина-гребёнка' },
  CTRL: { hex: '#D98CFF', name: 'Цепь управления' },
};

export const KIND_META: Record<DeviceKind, { c: string; n: string; short: string }> = {
  main: { c: '#FF6B2C', n: 'Вводной АВ', short: 'Ввод' },
  mcb: { c: '#6FA8FF', n: 'Автомат группы', short: 'АВ' },
  rcd: { c: '#4FBF8B', n: 'УЗО', short: 'УЗО' },
  rcbo: { c: '#B98CFF', n: 'Дифавтомат АВДТ', short: 'АВДТ' },
  spd: { c: '#FFB020', n: 'УЗИП', short: 'УЗИП' },
  relay: { c: '#48D1CC', n: 'Реле напряжения', short: 'РН' },
  meter: { c: '#C9CDD3', n: 'Счётчик', short: 'Счётч.' },
  lamp: { c: '#FF758F', n: 'Индикация фаз', short: 'Лампы' },
  blank: { c: '#545D68', n: 'Заглушка', short: 'Загл.' },
  switch: { c: '#6DD5A8', n: 'Выключатель нагрузки', short: 'ВН' },
  contactor: { c: '#F4A261', n: 'Контактор', short: 'КМ' },
  timer: { c: '#8EA8FF', n: 'Таймер / астро-реле', short: 'Таймер' },
};

export interface BrandProfile {
  n: string;
  mult: number;
  pref: string;
  ka: number;
  quality: number;
  lead: number;
}

export const BRANDS: Record<string, BrandProfile> = {
  se: { n: 'Systeme Electric', mult: 1.0, pref: 'SE', ka: 6, quality: 92, lead: 4 },
  abb: { n: 'ABB', mult: 1.35, pref: 'S201', ka: 6, quality: 98, lead: 7 },
  lg: { n: 'Legrand', mult: 1.22, pref: 'RX3', ka: 6, quality: 95, lead: 6 },
  sch: { n: 'Schneider Electric', mult: 1.42, pref: 'A9', ka: 6, quality: 99, lead: 10 },
  hager: { n: 'Hager', mult: 1.28, pref: 'MBN', ka: 6, quality: 96, lead: 8 },
  iek: { n: 'IEK', mult: 0.72, pref: 'ВА47', ka: 4.5, quality: 78, lead: 3 },
  ekf: { n: 'EKF', mult: 0.68, pref: 'AVERES', ka: 4.5, quality: 75, lead: 3 },
};

export const PALETTE_ITEMS: {
  kind: DeviceKind;
  n: string;
  mod: number;
  price: number;
  r: string;
  amp: number;
  poles: string;
  ma?: number;
}[] = [
  { kind: 'relay', n: 'Реле напряжения', mod: 2, price: 5400, r: '63 А', amp: 63, poles: '2P' },
  { kind: 'spd', n: 'УЗИП класс II', mod: 4, price: 9800, r: '40 кА', amp: 40, poles: '4P' },
  { kind: 'meter', n: 'Счётчик 3ф DIN', mod: 4, price: 6900, r: '5(80) А', amp: 80, poles: '4P' },
  { kind: 'lamp', n: 'Индикатор фаз L1-L3', mod: 1, price: 1200, r: '3×LED', amp: 1, poles: '3P' },
  { kind: 'switch', n: 'Выключатель нагрузки', mod: 2, price: 2400, r: '63 А', amp: 63, poles: '2P' },
  { kind: 'contactor', n: 'Контактор модульный', mod: 2, price: 3200, r: '25 А', amp: 25, poles: '2P' },
  { kind: 'timer', n: 'Астро-таймер', mod: 2, price: 4800, r: '16 А', amp: 16, poles: '1P' },
  { kind: 'rcd', n: 'УЗО 30 мА', mod: 2, price: 4300, r: '40 А / 30мА', amp: 40, poles: '2P', ma: 30 },
  { kind: 'rcbo', n: 'Дифавтомат АВДТ', mod: 2, price: 4900, r: 'C16 / 30мА', amp: 16, poles: '2P', ma: 30 },
  { kind: 'mcb', n: 'Автомат C16', mod: 1, price: 900, r: 'C16', amp: 16, poles: '1P' },
  { kind: 'blank', n: 'Заглушка DIN', mod: 1, price: 120, r: 'резерв', amp: 0, poles: '1M' },
];

export const DEVICE_PRESETS = [
  { n: 'Светильники LED', kw: 0.15, cat: 'light', mot: false, ph: 1 as const },
  { n: 'Люстра', kw: 0.25, cat: 'light', mot: false, ph: 1 as const },
  { n: 'Розеточная группа', kw: 2.0, cat: 'socket', mot: false, ph: 1 as const },
  { n: 'Холодильник', kw: 0.25, cat: 'socket', mot: true, ph: 1 as const },
  { n: 'Варочная панель', kw: 7.0, cat: 'power', mot: false, ph: 3 as const },
  { n: 'Духовой шкаф', kw: 3.5, cat: 'power', mot: false, ph: 1 as const },
  { n: 'Посудомоечная машина', kw: 2.2, cat: 'wet', mot: true, ph: 1 as const },
  { n: 'Стиральная машина', kw: 2.2, cat: 'wet', mot: true, ph: 1 as const },
  { n: 'Бойлер', kw: 2.0, cat: 'wet', mot: false, ph: 1 as const },
  { n: 'Тёплый пол', kw: 1.2, cat: 'wet', mot: false, ph: 1 as const },
  { n: 'Кондиционер', kw: 1.5, cat: 'clima', mot: true, ph: 1 as const },
  { n: 'Электрокотёл', kw: 9.0, cat: 'heat', mot: false, ph: 3 as const },
  { n: 'Насос скважины', kw: 1.5, cat: 'motor', mot: true, ph: 1 as const },
  { n: 'Привод ворот', kw: 0.8, cat: 'motor', mot: true, ph: 1 as const },
  { n: 'Зарядка EV', kw: 7.0, cat: 'ev', mot: false, ph: 3 as const },
  { n: 'Фасадная подсветка', kw: 0.8, cat: 'out', mot: false, ph: 1 as const },
];

export const CIRCUIT_TEMPLATES = [
  { n: 'Освещение', kw: 0.6, cat: 'light', wet: false, out: false, mot: false, ph: 1 as const },
  { n: 'Розетки', kw: 2.0, cat: 'socket', wet: false, out: false, mot: false, ph: 1 as const },
  { n: 'Кухня силовая', kw: 3.5, cat: 'power', wet: true, out: false, mot: false, ph: 1 as const },
  { n: 'Санузел', kw: 2.5, cat: 'wet', wet: true, out: false, mot: false, ph: 1 as const },
  { n: 'Бойлер', kw: 2.0, cat: 'wet', wet: true, out: false, mot: false, ph: 1 as const },
  { n: 'Кондиционер', kw: 1.5, cat: 'clima', wet: false, out: false, mot: true, ph: 1 as const },
  { n: 'Уличное освещение', kw: 1.0, cat: 'out', wet: false, out: true, mot: false, ph: 1 as const },
  { n: 'Насос', kw: 1.5, cat: 'motor', wet: true, out: true, mot: true, ph: 1 as const },
  { n: 'Зарядка EV', kw: 7.0, cat: 'ev', wet: false, out: true, mot: false, ph: 3 as const },
  { n: 'Электрокотёл', kw: 9.0, cat: 'heat', wet: true, out: false, mot: false, ph: 3 as const },
];

export const ROOM_TYPES: Record<string, string> = {
  living: 'Жилая',
  kitchen: 'Кухня',
  bath: 'Санузел',
  hall: 'Холл',
  tech: 'Техпом.',
  garage: 'Гараж',
  outdoor: 'Улица',
  prod: 'Производство',
};

export const WIRE_WAYS: Record<string, string> = {
  hidden: 'скрытая в стене',
  ceiling: 'гофра по потолку',
  tray: 'лоток',
  ground: 'ПНД в земле',
  open: 'открытая',
};

export function labelCat(c: string): string {
  return (
    {
      light: 'освещение',
      socket: 'розетки',
      wet: 'влажная зона',
      power: 'силовая',
      clima: 'климат',
      motor: 'двигатель',
      heat: 'отопление',
      ev: 'зарядка EV',
      out: 'улица',
    }[c] || c
  );
}

export function createDemoState(): AppState {
  return {
    pj: {
      name: 'Резиденция «Графит»',
      type: 'house',
      ph: 3,
      earth: 'TN-C-S',
      entry: 'air',
      P: 15,
      cos: 0.95,
      ku: 0.6,
      ip: 'IP54',
      rail: 18,
      brand: 'se',
      res: 20,
      mainIn: true,
      opts: { spd: true, relay: true, meter: true },
      cabRes: 15,
    },
    floors: [
      { id: 'f1', name: '1 этаж · жилой', level: 0 },
      { id: 'f2', name: '2 этаж · спальни', level: 1 },
      { id: 'f3', name: 'Цоколь и участок', level: 2 },
    ],
    rooms: [
      {
        id: 'r1',
        fid: 'f1',
        name: 'Гостиная',
        type: 'living',
        area: 34,
        perim: 24,
        h: 3,
        dist: 14,
        wire: 'ceiling',
        wet: 0,
        ku: 0.7,
        devs: [
          { n: 'Люстра', kw: 0.25, q: 1, ph: 1, cat: 'light', mot: false },
          { n: 'Розеточная группа', kw: 2.0, q: 1, ph: 1, cat: 'socket', mot: false },
          { n: 'Кондиционер', kw: 1.5, q: 1, ph: 1, cat: 'clima', mot: true },
        ],
      },
      {
        id: 'r2',
        fid: 'f1',
        name: 'Кухня-столовая',
        type: 'kitchen',
        area: 22,
        perim: 20,
        h: 3,
        dist: 11,
        wire: 'ceiling',
        wet: 1,
        ku: 0.7,
        devs: [
          { n: 'Светильники LED', kw: 0.15, q: 2, ph: 1, cat: 'light', mot: false },
          { n: 'Варочная панель', kw: 7.0, q: 1, ph: 3, cat: 'power', mot: false },
          { n: 'Посудомоечная машина', kw: 2.2, q: 1, ph: 1, cat: 'wet', mot: true },
        ],
      },
      {
        id: 'r3',
        fid: 'f2',
        name: 'Санузел 2 этаж',
        type: 'bath',
        area: 9,
        perim: 12,
        h: 3,
        dist: 24,
        wire: 'hidden',
        wet: 2,
        ku: 0.7,
        devs: [
          { n: 'Стиральная машина', kw: 2.2, q: 1, ph: 1, cat: 'wet', mot: true },
          { n: 'Тёплый пол', kw: 1.2, q: 1, ph: 1, cat: 'wet', mot: false },
        ],
      },
      {
        id: 'r4',
        fid: 'f3',
        name: 'Котельная и участок',
        type: 'tech',
        area: 18,
        perim: 16,
        h: 3,
        dist: 8,
        wire: 'tray',
        wet: 1,
        ku: 0.8,
        devs: [
          { n: 'Электрокотёл', kw: 9.0, q: 1, ph: 3, cat: 'heat', mot: false },
          { n: 'Насос скважины', kw: 1.5, q: 1, ph: 1, cat: 'motor', mot: true },
          { n: 'Фасадная подсветка', kw: 0.8, q: 1, ph: 1, cat: 'out', mot: false },
        ],
      },
    ],
    circuits: [
      { id: 'c1', n: 'Гостиная · освещение', rid: 'r1', kw: 0.4, ph: 1, cat: 'light', wet: false, out: false, mot: false, L: 21, assign: 'L1', brk: 10, cab: 1.5, ku: 0.7 },
      { id: 'c2', n: 'Гостиная · розетки', rid: 'r1', kw: 2.0, ph: 1, cat: 'socket', wet: false, out: false, mot: false, L: 25, assign: 'L1', brk: 16, cab: 2.5, ku: 0.7 },
      { id: 'c3', n: 'Кондиционер гостиной', rid: 'r1', kw: 1.5, ph: 1, cat: 'clima', wet: false, out: false, mot: true, L: 18, assign: 'L2', brk: 16, cab: 2.5, ku: 0.7 },
      { id: 'c4', n: 'Варочная панель', rid: 'r2', kw: 7.0, ph: 3, cat: 'power', wet: false, out: false, mot: false, L: 15, assign: '3ф', brk: 16, cab: 2.5, ku: 0.7 },
      { id: 'c5', n: 'Посудомойка · кухня', rid: 'r2', kw: 2.2, ph: 1, cat: 'wet', wet: true, out: false, mot: true, L: 17, assign: 'L2', brk: 16, cab: 2.5, ku: 0.7 },
      { id: 'c6', n: 'Санузел · стиральная + пол', rid: 'r3', kw: 3.4, ph: 1, cat: 'wet', wet: true, out: false, mot: true, L: 31, assign: 'L3', brk: 20, cab: 2.5, ku: 0.7 },
      { id: 'c7', n: 'Электрокотёл 9 кВт', rid: 'r4', kw: 9.0, ph: 3, cat: 'heat', wet: true, out: false, mot: false, L: 12, assign: '3ф', brk: 16, cab: 2.5, ku: 0.8 },
      { id: 'c8', n: 'Фасад (через таймер/КМ)', rid: 'r4', kw: 0.8, ph: 1, cat: 'out', wet: false, out: true, mot: false, L: 24, assign: 'L3', brk: 10, cab: 1.5, ku: 0.8 },
    ],
    rails: [],
    extra: [
      { id: 'x_lamp', kind: 'lamp', tag: 'HL1', name: 'Индикатор фаз L1-L3', rating: '3×LED', mod: 1, amp: 1, poles: '3P', price: 1200 },
      { id: 'x_timer', kind: 'timer', tag: 'KT1', name: 'Астро-таймер фасада', rating: '16 А', mod: 2, amp: 16, poles: '1P', price: 4800 },
      { id: 'x_km', kind: 'contactor', tag: 'KM1', name: 'Контактор освещения', rating: '25 А', mod: 2, amp: 25, poles: '2P', price: 3200 },
    ],
    customWires: [
      { id: 'cw1', fromDev: 'x_timer', fromPin: 'b0', toDev: 'x_km', toPin: 't0', color: 'CTRL', sec: 1.5, label: 'Катушка КМ1' },
    ],
    hiddenAutoWires: [],
    placedStickers: [
      {
        id: 'ps_brand_1',
        templateId: 'st_brand_se',
        category: 'brand',
        title: 'Systeme Electric',
        subtitle: 'CITY9 / ЩР-1',
        icon: 'award',
        color: '#22C55E',
        bg: '#101C16',
        brandKey: 'se',
        shape: 'badge',
        x: 472,
        y: 16,
        scale: 1,
        onCover: true,
      },
      {
        id: 'ps_spec_1',
        templateId: 'st_spec_hv',
        category: 'special',
        title: '400 / 230 V',
        subtitle: 'ОПАСНО',
        icon: 'zap',
        color: '#FACC15',
        bg: '#231F0B',
        shape: 'hazard',
        x: 68,
        y: 14,
        scale: 0.95,
        onCover: true,
      },
    ],
    customStickers: [],
  };
}

export const STICKER_ICON_OPTIONS: { id: StickerIconId; label: string }[] = [
  { id: 'lamp', label: 'Свет' },
  { id: 'plug', label: 'Розетки' },
  { id: 'kitchen', label: 'Плита' },
  { id: 'flame', label: 'Котёл' },
  { id: 'snowflake', label: 'Климат' },
  { id: 'droplets', label: 'Вода/СУ' },
  { id: 'car', label: 'EV/Гараж' },
  { id: 'wifi', label: 'Сеть' },
  { id: 'gate', label: 'Ворота' },
  { id: 'fan', label: 'Вент.' },
  { id: 'cpu', label: 'Авт.' },
  { id: 'zap', label: 'Ток' },
  { id: 'shield', label: 'Охрана' },
  { id: 'earth', label: 'PE' },
  { id: 'lock', label: 'Замок' },
  { id: 'award', label: 'Знак' },
];

export const STICKER_TEMPLATES: StickerTemplate[] = [
  // Manufacturer Brand Logos
  { id: 'st_brand_abb', category: 'brand', title: 'ABB', subtitle: 'System pro M', icon: 'award', color: '#EF4444', bg: '#1D1214', brandKey: 'abb', shape: 'badge' },
  { id: 'st_brand_sch', category: 'brand', title: 'Schneider', subtitle: 'Acti9 Series', icon: 'award', color: '#22C55E', bg: '#101D14', brandKey: 'sch', shape: 'badge' },
  { id: 'st_brand_lg', category: 'brand', title: 'Legrand', subtitle: 'RX3 / DX3', icon: 'award', color: '#F97316', bg: '#1E1510', brandKey: 'lg', shape: 'badge' },
  { id: 'st_brand_hager', category: 'brand', title: 'Hager', subtitle: 'volta / MBN', icon: 'award', color: '#38BDF8', bg: '#101A22', brandKey: 'hager', shape: 'badge' },
  { id: 'st_brand_se', category: 'brand', title: 'Systeme Electric', subtitle: 'CITY9 / ЩР', icon: 'award', color: '#22C55E', bg: '#101C16', brandKey: 'se', shape: 'badge' },
  { id: 'st_brand_iek', category: 'brand', title: 'IEK', subtitle: 'KARAT PRO', icon: 'award', color: '#FACC15', bg: '#1D1A0E', brandKey: 'iek', shape: 'badge' },
  { id: 'st_brand_ekf', category: 'brand', title: 'EKF', subtitle: 'AVERES', icon: 'award', color: '#FB7185', bg: '#1E1216', brandKey: 'ekf', shape: 'badge' },

  // Consumer Icon Stickers
  { id: 'st_cons_light', category: 'consumer', title: 'Освещение', subtitle: 'LED / Люстры', icon: 'lamp', color: '#FFA05C', bg: '#1E1813', shape: 'plaque' },
  { id: 'st_cons_socket', category: 'consumer', title: 'Розетки', subtitle: '230 В · 16А', icon: 'plug', color: '#6FA8FF', bg: '#131A24', shape: 'plaque' },
  { id: 'st_cons_kitchen', category: 'consumer', title: 'Варочная', subtitle: 'Плита / Духовка', icon: 'kitchen', color: '#FF6B2C', bg: '#211512', shape: 'plaque' },
  { id: 'st_cons_bath', category: 'consumer', title: 'Санузел', subtitle: 'УЗО 30мА', icon: 'droplets', color: '#38BDF8', bg: '#111C24', shape: 'plaque' },
  { id: 'st_cons_heat', category: 'consumer', title: 'Котёл', subtitle: 'Отопление', icon: 'flame', color: '#FF5A46', bg: '#221414', shape: 'plaque' },
  { id: 'st_cons_clima', category: 'consumer', title: 'Климат', subtitle: 'Кондиционер', icon: 'snowflake', color: '#48D1CC', bg: '#111E20', shape: 'plaque' },
  { id: 'st_cons_ev', category: 'consumer', title: 'Зарядка EV', subtitle: '3ф · 7–22 кВт', icon: 'car', color: '#4FBF8B', bg: '#111E17', shape: 'plaque' },
  { id: 'st_cons_wifi', category: 'consumer', title: 'Слаботочка', subtitle: 'Роутер / Сервер', icon: 'wifi', color: '#B98CFF', bg: '#1A1424', shape: 'plaque' },
  { id: 'st_cons_gate', category: 'consumer', title: 'Ворота / Улица', subtitle: 'Привод / Фасад', icon: 'gate', color: '#A3E635', bg: '#171E11', shape: 'plaque' },
  { id: 'st_cons_vent', category: 'consumer', title: 'Вентиляция', subtitle: 'Рекуператор', icon: 'fan', color: '#94A3B8', bg: '#171A1F', shape: 'plaque' },

  // Special Technical & Safety Stickers
  { id: 'st_spec_hv', category: 'special', title: '400 / 230 V', subtitle: 'ОПАСНО', icon: 'zap', color: '#FACC15', bg: '#231F0B', shape: 'hazard' },
  { id: 'st_spec_pe', category: 'special', title: 'ЗАЗЕМЛЕНО', subtitle: 'Шина PE', icon: 'earth', color: '#A3E635', bg: '#162010', shape: 'round' },
  { id: 'st_spec_loto', category: 'special', title: 'НЕ ВКЛЮЧАТЬ!', subtitle: 'Работают люди', icon: 'lock', color: '#FF5A46', bg: '#261212', shape: 'plaque' },
  { id: 'st_spec_main', category: 'special', title: 'ГЛАВНЫЙ ВВОД', subtitle: 'Отключить при ЧС', icon: 'shield', color: '#FF6B2C', bg: '#231510', shape: 'plaque' },
  { id: 'st_spec_otk', category: 'special', title: 'ПРОВЕРЕНО', subtitle: 'ОТК · ГОДЕН', icon: 'award', color: '#4FBF8B', bg: '#102018', shape: 'round' },
  { id: 'st_spec_avr', category: 'special', title: 'АВТОМАТИКА', subtitle: 'РН / Таймер / КМ', icon: 'cpu', color: '#8EA8FF', bg: '#141926', shape: 'plaque' },
];
