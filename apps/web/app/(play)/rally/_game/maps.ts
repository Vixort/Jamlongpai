/**
 * The courses of ซิ่งกู้ภัย!. Every team races the same route, like a racing game. A course is a list
 * of segments; each turns gradually by `turn` degrees over `len` metres (positive = to the right) and
 * belongs to a zone that decides its scenery and width. Keep every bend's radius at least half + 3 m
 * and the legs of a hairpin apart (docs/rally-map-plan/route2.py checks both).
 *
 * The scenery is built in Blender by scripts/rally-map.py from this course and loaded as
 * /games/rally/<id>.glb: change the course, then rebuild the map (see that script).
 */

export type MapId = 'flood' | 'fire';

export interface Zone {
  name: string;
  /** Half the width of the lane in metres (a segment may override it). */
  half: number;
  /** What lines the banks (flood) or the road (fire). */
  decor:
    | 'pier'
    | 'temple'
    | 'village'
    | 'market'
    | 'forest'
    | 'tunnel'
    | 'fields'
    | 'bridge'
    | 'rubber'
    | 'hill'
    | 'burning'
    | 'creek'
    | 'yard';
}

/**
 * Ramp side: -1 left, 1 right, 0 middle, 2 the whole width, 3 a narrow 2.5 m middle. Size: 0 low hop,
 * 1 normal, 2 big jump, 3 a launcher high over the trees. `to`: a leap; hit at boost speed, the ramp
 * throws the boat over the roofs to land at that distance (slower, it is only a hop).
 */
export type RampDef = [s: number, side: -1 | 0 | 1 | 2 | 3, size?: 0 | 1 | 2 | 3, to?: number];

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
  /**
   * Shortcuts across a hairpin: a gap in the bank at `from` opens onto a straight narrow channel that
   * comes back out at `to`. [from s, to s, side, half width, what is inside: staggered posts, item
   * boxes that only give good things, trees to weave through, or nothing but a climb so steep that
   * only nitro gets up it].
   */
  cuts: [number, number, -1 | 1, number, 'posts' | 'boxes' | 'trees' | 'steep'][];
  /**
   * A land course: the road has hills ([s, height m, crest radius m]: straight grades between knots,
   * rounded by a curve of that radius, 160 m if left out) and soft shoulders instead of banks.
   */
  hills?: [number, number, number?][];
  /** Boost pads: [s, lateral centre (right +)]. */
  pads: [number, number][];
  /** Fast-flowing water that carries a boat along: [from s, to s, lateral centre, half width]. */
  currents: [number, number, number, number][];
  /** Road bridges over the lane. */
  bridges: number[];
  /** Rows of item boxes across the lane. */
  boxes: number[];
  /** Flat roofs by the lane where grandmas may wait: [s, side (-1 left, 1 right)]. */
  roofs: [number, -1 | 1][];
  /** Trees standing in the lane, to dodge: [s, lateral centre (right +)]. */
  trees: [number, number][];
  sky: string;
  water: string;
  fog: string;
}

export const MAPS: Record<MapId, MapDef> = {
  flood: {
    id: 'flood',
    name: 'น้ำท่วมหมู่บ้าน',
    vehicle: 'เรือกู้ภัย',
    blurb: 'ดริฟต์อ้อมเจดีย์ หักศอกในซอยแคบ ส่ายผ่านตลาดน้ำ หลบต้นไม้กลางป่า มุดอุโมงค์ แล้วเหินข้ามฝายไปศูนย์อพยพ',
    ready: true,
    // 2.24 km to the line in eight stretches (docs/rally-map-plan): a wide start, a temple yard with a
    // hairpin round the chedi, an alley of six square corners, a market of S-bends and a hairpin, a
    // flooded forest with trees in the water, a tunnel with two square corners, open fields with dike
    // hops and a hairpin round the windmill, then the bridge and the big weir jump.
    zones: [
      { name: 'ท่าน้ำ', half: 14, decor: 'pier' },
      { name: 'ลานวัด', half: 11, decor: 'temple' },
      { name: 'ซอยแคบ', half: 7, decor: 'village' },
      { name: 'ตลาดน้ำ', half: 11, decor: 'market' },
      { name: 'ป่าน้ำท่วม', half: 10, decor: 'forest' },
      { name: 'อุโมงค์', half: 8, decor: 'tunnel' },
      { name: 'ทุ่งนา', half: 18, decor: 'fields' },
      { name: 'ฝายน้ำล้น', half: 10, decor: 'bridge' },
    ],
    segs: [
      [80, 0, 0],
      [70, 0, 0],
      // 150 the temple gate, then the hairpin round the chedi
      [30, 0, 1, 9],
      [40, -90, 1, 10],
      [36, 0, 1, 10],
      [66, 180, 1, 10],
      [36, 0, 1, 10],
      [40, -90, 1, 10],
      [40, 0, 1, 12],
      // 438 the alley: six square corners
      [30, 0, 2],
      [16, 90, 2],
      [40, 0, 2],
      [16, -90, 2],
      [40, 0, 2],
      [16, -90, 2],
      [46, 0, 2],
      [16, 90, 2],
      [34, 0, 2],
      [16, 90, 2],
      [36, 0, 2],
      [16, -90, 2],
      [40, 0, 2, 8],
      // 800 the market: four S-bends, then the hairpin round the market hall
      [40, 0, 3],
      [36, -70, 3],
      [40, 140, 3],
      [40, -140, 3],
      [36, 70, 3],
      [40, 0, 3],
      [40, 90, 3],
      [30, 0, 3],
      [70, -180, 3],
      [30, 0, 3],
      [40, 90, 3],
      // 1242 the flooded forest
      [40, 0, 4],
      [60, -40, 4],
      [50, 35, 4],
      [60, -40, 4],
      [50, 45, 4],
      // 1502 the tunnel under the expressway
      [50, 0, 5],
      [18, -90, 5],
      [36, 0, 5],
      [18, 90, 5],
      [50, 0, 5],
      // 1674 the rice fields: dike hops, then the hairpin round the windmill
      [40, 0, 6, 16],
      [60, -60, 6, 16],
      [90, 0, 6, 16],
      [70, 180, 6, 13],
      [50, 0, 6, 13],
      [70, -120, 6, 14],
      // 2054 the bridge, the weir and the line at 2244
      [50, 0, 7],
      [60, 0, 7, 12],
      [70, 0, 7, 13],
      // past the line, room to stop before the evacuation hill
      [80, 0, 7, 13],
    ],
    ramps: [
      // B: a fallen shop sign; at boost speed it throws the boat over two corners of the alley
      [674, 1, 1, 764],
      [1188, 1],
      // D: a log between two trees that sends the boat over the treetops
      [1342, 3, 3],
      [1780, 2, 0],
      [1800, 2, 0],
      [1820, 2, 0],
      [1950, -1],
      [2190, 2, 2],
    ],
    pads: [
      [100, -5],
      [100, 5],
      [405, 0],
      [498, 0],
      [612, 0],
      [664, 3],
      [770, 0],
      [1005, 0],
      [1662, 0],
      [1688, -6],
      [1688, 6],
      [2120, 0],
      [2172, 0],
    ],
    currents: [
      [1696, 1772, 0, 4],
      [2060, 2150, -4, 3],
    ],
    // A: under the temple cloister, C: under the stilt houses of the market
    cuts: [
      [238, 340, 1, 2.5, 'posts'],
      [1090, 1184, -1, 2.6, 'boxes'],
    ],
    bridges: [2104],
    boxes: [130, 420, 785, 1015, 1225, 1710, 2075],
    roofs: [
      [176, 1],
      [239, -1],
      [298, -1],
      [369, 1],
      [426, -1],
      [494, 1],
      [558, -1],
      [615, -1],
      [683, -1],
      [739, -1],
      [805, -1],
      [863, 1],
      [921, 1],
      [986, -1],
      [1060, 1],
      [1119, 1],
      [1180, 1],
      [1249, -1],
      [1326, 1],
      [1395, -1],
      [1460, 1],
      [1732, -1],
      [1791, 1],
      [1849, -1],
      [1912, -1],
      [1986, 1],
      [2046, -1],
    ],
    trees: [
      [1262, -4],
      [1280, 4],
      [1318, 5],
      [1342, -3],
      [1342, 3],
      [1362, 4],
      [1382, -4],
      // (none where a boat off the log lands, round 1390–1410)
      [1424, -5],
      [1446, 4],
      [1470, -2],
    ],
    sky: '#b7dcef',
    water: '#3f7fb3',
    fog: '#b7dcef',
  },
  fire: {
    id: 'fire',
    name: 'ไฟลามสวนยาง',
    vehicle: 'รถกระบะกู้ภัย',
    blurb: 'ซิ่งกระบะเหินเนินในสวนยาง ไต่หักศอกขึ้นเขา ฝ่าแนวไฟบนสันเขา ข้ามสะพานไม้สูง แล้วบินข้ามห้วยไปวัดบนเนิน',
    ready: true,
    // 2.34 km to the line (docs/rally-map-plan/fire/route.py draws and checks it): a village, rubber
    // rows over three jump crests and an S, two hairpins up the hill, the burning ridge, a steep drop
    // onto a trestle high over the rubber rows, the ravine (jumped on nitro), the smokehouse yard and
    // the temple on its hill.
    zones: [
      { name: 'หมู่บ้านต้นทาง', half: 13, decor: 'village' },
      { name: 'สวนยางเนินลูกคลื่น', half: 10, decor: 'rubber' },
      { name: 'ทางขึ้นเขา', half: 9, decor: 'hill' },
      { name: 'สันเขาแนวไฟ', half: 10, decor: 'burning' },
      { name: 'ทางลงเขา', half: 10, decor: 'hill' },
      { name: 'ลำห้วย', half: 8, decor: 'creek' },
      { name: 'ลานโรงรมยาง', half: 8, decor: 'yard' },
      { name: 'วัดบนเนิน', half: 13, decor: 'temple' },
    ],
    segs: [
      [70, 0, 0],
      [50, 0, 0],
      [40, -30, 1],
      [60, 0, 1],
      [40, 30, 1],
      [80, 0, 1],
      [50, -80, 1],
      [70, 160, 1],
      [50, -80, 1],
      [60, 0, 1],
      [60, -90, 1],
      [70, 0, 2],
      [70, 180, 2],
      [100, 0, 2],
      [70, -180, 2],
      [130, 0, 2],
      [50, -90, 2],
      [80, 0, 3],
      [60, -80, 3],
      [80, 160, 3],
      [60, -80, 3],
      [60, 0, 3],
      [60, -90, 3],
      [60, 0, 4],
      // The trestle over the rubber rows.
      [90, 0, 4, 8],
      [60, 0, 4],
      [60, -45, 4],
      [50, 0, 4],
      [50, 0, 4],
      [50, 110, 5],
      // The bridge over the creek.
      [40, 0, 5, 6],
      [70, -155, 5],
      [30, 0, 6],
      [18, 90, 6],
      [26, 0, 6],
      [18, -90, 6],
      [40, 0, 6],
      [18, -90, 6],
      [26, 0, 6],
      [18, 90, 6],
      [40, 0, 6],
      [60, -30, 7, 12],
      [70, 0, 7],
    ],
    hills: [
      [0, 0],
      [160, 0],
      [190, 4, 38],
      [260, 0, 60],
      [300, 4.5, 36],
      [340, 0, 60],
      [510, 0],
      [540, 4, 32],
      [630, 0, 60],
      [770, 10],
      [940, 22],
      [1070, 33],
      [1120, 34, 80],
      [1340, 32],
      [1520, 30, 60],
      [1580, 22, 80],
      [1670, 17],
      [1790, 8],
      [1830, 9, 26],
      [1890, 3, 40],
      [2080, 3],
      [2284, 3],
      [2344, 8],
      [2414, 8],
    ],
    // The ravine: on nitro the ramp throws the pickup straight over the creek to the far side.
    ramps: [[1888, 0, 1, 2039]],
    cuts: [
      [361, 487, 1, 7, 'trees'],
      [840, 970, -1, 6, 'steep'],
      [1223, 1376, 1, 8, 'trees'],
      [2089, 2234, -1, 6, 'posts'],
    ],
    pads: [
      [480, 0],
      [1100, 0],
      [1560, 3],
      [2300, 0],
    ],
    currents: [],
    bridges: [],
    boxes: [230, 600, 980, 1420, 1860, 2250],
    // Porches where grandmas wait for the pickup.
    roofs: [
      [110, 1],
      [150, -1],
      [300, -1],
      [560, 1],
      [720, 1],
      [900, -1],
      [1010, -1],
      [1180, 1],
      [1260, -1],
      [1440, 1],
      [1480, -1],
      [1720, 1],
      [2000, -1],
      [2150, 1],
      [2300, -1],
    ],
    // Burning trees fallen across the ridge road.
    trees: [
      [1150, -4],
      [1290, 3],
      [1450, -3],
      [1505, 4],
    ],
    sky: '#f2b47c',
    water: '#5f8f9a',
    fog: '#e4a374',
  },
};

export const MAP_LIST = Object.values(MAPS);
export const isMapId = (v: unknown): v is MapId => v === 'flood' || v === 'fire';
