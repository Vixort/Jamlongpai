/**
 * The courses of ซิ่งกู้ภัย!. Every team races the same single route, like a racing game: no forks,
 * no shortcuts. A course is a list of segments; each turns gradually by `turn` degrees over `len`
 * metres (positive = to the right) and belongs to a zone that decides its scenery and width.
 * The heading always stays within ±75° of "north", so a route can never cross itself.
 */

export type MapId = 'flood' | 'fire';

export interface Zone {
  name: string;
  /** Half the width of the water lane in metres (a segment may override it). */
  half: number;
  /** What lines the banks. */
  decor: 'temple' | 'village' | 'market' | 'fields' | 'bridge';
}

/** Ramp side: -1 left, 1 right, 0 middle, 2 the whole width. Size: 0 low hop, 1 normal, 2 big jump. */
export type RampDef = [s: number, side: -1 | 0 | 1 | 2, size?: 0 | 1 | 2];

export interface MapDef {
  id: MapId;
  name: string;
  vehicle: string;
  blurb: string;
  ready: boolean;
  zones: Zone[];
  /** [length m, turn degrees (right +), zone index, half width override] */
  segs: [number, number, number, number?][];
  ramps: RampDef[];
  /** Boost pads: [s, lateral centre (right +)]. */
  pads: [number, number][];
  /** Fast-flowing water that carries a boat along: [from s, to s, lateral centre, half width]. */
  currents: [number, number, number, number][];
  /** Road bridges over the lane. */
  bridges: number[];
  /** Rows of item boxes across the lane. */
  boxes: number[];
  sky: string;
  water: string;
  fog: string;
}

export const MAPS: Record<MapId, MapDef> = {
  flood: {
    id: 'flood',
    name: 'น้ำท่วมหมู่บ้าน',
    vehicle: 'เรือกู้ภัย',
    blurb: 'ดริฟต์โค้งใหญ่ลานวัด ลัดซอยแคบ ส่ายผ่านตลาดน้ำ กระโดดคันนา แล้วเหินข้ามฝายไปศูนย์อพยพ',
    ready: true,
    // About 2.5 km, five stretches that each ride differently:
    // a wide temple yard with a long drift sweeper, a narrow alley of tight chicanes, a floating market
    // of S-bends, open rice fields with dike hops and a fast current, then the bridges and a big weir jump.
    zones: [
      { name: 'ลานวัด', half: 14, decor: 'temple' },
      { name: 'ซอยแคบ', half: 7, decor: 'village' },
      { name: 'ตลาดน้ำ', half: 11, decor: 'market' },
      { name: 'ทุ่งนา', half: 18, decor: 'fields' },
      { name: 'ฝายน้ำล้น', half: 10, decor: 'bridge' },
    ],
    segs: [
      [80, 0, 0],
      [70, 0, 0],
      [90, 40, 0],
      [60, 0, 0],
      [120, -95, 0, 16],
      [50, 0, 0, 12],
      [40, 0, 1],
      [45, 75, 1],
      [30, 0, 1],
      [45, -75, 1],
      [30, 0, 1],
      [50, 85, 1],
      [60, 0, 1],
      [45, -70, 1],
      [40, 0, 1],
      [45, 60, 1],
      [35, 0, 1, 8],
      [60, -30, 2],
      [50, 0, 2],
      [70, 55, 2],
      [40, 0, 2],
      [80, -90, 2],
      [40, 0, 2],
      [70, 70, 2],
      [40, 0, 2],
      [60, -55, 2],
      [40, 0, 2, 13],
      [60, 35, 3, 16],
      [220, 0, 3],
      [120, 70, 3],
      [40, 0, 3, 16],
      [130, -130, 3],
      [40, 0, 3, 14],
      [60, 55, 4],
      [60, 0, 4],
      [70, -40, 4],
      [70, 40, 4],
      [50, 0, 4, 12],
      [110, 0, 4, 13],
    ],
    ramps: [
      [740, 0],
      [1258, 1],
      [1590, 2, 0],
      [1645, 2, 0],
      [1700, 2, 0],
      [1750, 2, 0],
      [2015, -1],
      [2385, 2, 2],
    ],
    pads: [
      [110, -5],
      [110, 5],
      [570, 0],
      [645, 0],
      [725, -3],
      [840, 0],
      [1135, -4],
      [1368, 3],
      [1905, -6],
      [1905, 6],
      [2195, 0],
      [2368, 0],
    ],
    currents: [
      [975, 1150, 0, 2.6],
      [1770, 1880, -9, 4],
      [1930, 2050, 9, 4],
    ],
    bridges: [2185, 2300],
    boxes: [200, 520, 1020, 1310, 1520, 2120],
    sky: '#b7dcef',
    water: '#3f7fb3',
    fog: '#b7dcef',
  },
  fire: {
    id: 'fire',
    name: 'ไฟลามสวนยาง',
    vehicle: 'รถกระบะกู้ภัย',
    blurb: 'ขับกระบะฝ่าฝุ่นควันในสวนยาง ข้ามสะพานไม้ ก่อนแนวไฟจะลามถึง',
    ready: false,
    zones: [],
    segs: [],
    ramps: [],
    pads: [],
    currents: [],
    bridges: [],
    boxes: [],
    sky: '#f0b27a',
    water: '#8a6a3f',
    fog: '#e8a06a',
  },
};

export const MAP_LIST = Object.values(MAPS);
export const isMapId = (v: unknown): v is MapId => v === 'flood' || v === 'fire';
