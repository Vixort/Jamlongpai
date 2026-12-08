/**
 * The courses of ซิ่งกู้ภัย!. Every team races the same single route, like a racing game: no forks,
 * no shortcuts. A course is a list of segments; each turns gradually by `turn` degrees over `len`
 * metres (positive = to the right) and belongs to a zone that decides its scenery and width.
 * The heading always stays within ±75° of "north", so a route can never cross itself.
 */

export type MapId = 'flood' | 'fire';

export interface Zone {
  name: string;
  /** Half the width of the water lane in metres. */
  half: number;
  /** What lines the banks. */
  decor: 'temple' | 'village' | 'market' | 'fields' | 'bridge';
}

export interface MapDef {
  id: MapId;
  name: string;
  vehicle: string;
  blurb: string;
  ready: boolean;
  zones: Zone[];
  /** [length m, turn degrees (right +), zone index] */
  segs: [number, number, number][];
  /** Where a team may launch off a ramp: [s, which side (-1 left, 1 right, 0 middle)]. */
  ramps: [number, -1 | 0 | 1][];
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
    blurb: 'ออกจากลานวัด ผ่านซอยหมู่บ้าน ตลาดน้ำท่วม ทุ่งนา แล้วข้ามสะพานไปศูนย์อพยพบนเนิน',
    ready: true,
    zones: [
      { name: 'ลานวัด', half: 13, decor: 'temple' },
      { name: 'ซอยหมู่บ้าน', half: 12, decor: 'village' },
      { name: 'ตลาดน้ำท่วม', half: 10, decor: 'market' },
      { name: 'ทุ่งนา', half: 15, decor: 'fields' },
      { name: 'สะพานเข้าเมือง', half: 11, decor: 'bridge' },
    ],
    segs: [
      [90, 0, 0],
      [110, 0, 0],
      [100, 35, 0],
      [110, 0, 0],
      [140, -50, 0],
      [80, 0, 0],
      [100, -25, 1],
      [90, 0, 1],
      [110, 55, 1],
      [70, 0, 1],
      [120, -70, 1],
      [90, 0, 1],
      [100, 40, 1],
      [80, 0, 1],
      [90, -30, 2],
      [60, 0, 2],
      [80, 60, 2],
      [50, 0, 2],
      [90, -75, 2],
      [60, 0, 2],
      [90, 45, 2],
      [60, 0, 2],
      [220, -20, 3],
      [260, 0, 3],
      [160, 35, 3],
      [240, 0, 3],
      [90, -60, 4],
      [80, 60, 4],
      [70, -50, 4],
      [80, 0, 4],
      [70, 0, 4],
    ],
    ramps: [
      [520, 1],
      [930, -1],
      [1320, 0],
      [1760, 1],
      [2120, -1],
      [2420, 0],
      [2680, 1],
      [2980, -1],
    ],
    boxes: [260, 640, 1060, 1450, 1880, 2280, 2620, 2930],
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
    boxes: [],
    sky: '#f0b27a',
    water: '#8a6a3f',
    fog: '#e8a06a',
  },
};

export const MAP_LIST = Object.values(MAPS);
export const isMapId = (v: unknown): v is MapId => v === 'flood' || v === 'fire';
