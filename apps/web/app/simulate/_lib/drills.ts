import type { FireScenario } from './fire';
import type { SimState } from './model';
import { QUAKE_PRESETS, type QuakeScenario } from './quake';

/**
 * Practice drills: the user plays someone in the flooded street and decides what to do as the water
 * comes up. The flood model only sets the scene (when the water reaches the house, which streets are
 * deep); what is being practised is the decisions, which hold whatever the exact depth turns out to be.
 *
 * Advice here follows the usual Thai and international guidance (ปภ., กฟน., กทม., NWS). The wording
 * must be checked against the agencies' own documents before launch (see docs/practice-mode.md).
 */

export type Score = 'safety' | 'property' | 'prep';

export const SCORE_LABEL: Record<Score, string> = {
  safety: 'ความปลอดภัยของคน',
  prep: 'การเตรียมตัว',
  property: 'ทรัพย์สิน',
};

export type Verdict = 'good' | 'ok' | 'bad';

export interface DrillChoice {
  id: string;
  label: string;
  /** Minutes it takes; the water keeps rising meanwhile. */
  costMin: number;
  points: Partial<Record<Score, number>>;
  verdict: Verdict;
  /** Why this was right or wrong, shown after choosing and in the summary. */
  why: string;
  /** Extra line that depends on earlier choices (by choice id). */
  note?: (chosen: Set<string>) => string | null;
  /** Show the safest walk from home to the nearest hospital. */
  route?: boolean;
  /** Picking this one excludes the others. */
  alone?: boolean;
}

export interface DrillEvent {
  id: string;
  /**
   * Fires at this hour of the storm, when the water at home reaches `homeCm`, (earthquake) this
   * many seconds after the shaking starts, or (fire) this many minutes after the first flame.
   */
  trigger: { atHour: number } | { homeCm: number } | { atSec: number } | { atMin: number };
  title: string;
  text: string;
  /** How many choices may be picked. */
  pick: number;
  /** Before the rain: the time spent does not eat into the storm. */
  before?: boolean;
  choices: DrillChoice[];
}

export type DrillHazard = 'flood' | 'quake' | 'fire';

interface DrillBase {
  id: string;
  hazard: DrillHazard;
  place: string;
  role: string;
  title: string;
  /** Who you are and what you have to look after. */
  intro: string;
  goal: string;
  home: { x: number; y: number; label: string };
  /** Clock time when the storm or shaking starts, hours (17 = 17:00). */
  startClock: number;
  events: DrillEvent[];
  hotlines: { n: string; who: string }[];
  /** The small print under the summary: what the model can and cannot say. */
  disclaimer: string;
}

export interface FloodDrill extends DrillBase {
  hazard: 'flood';
  storm: Pick<SimState, 'rain' | 'duration' | 'drain' | 'canal' | 'pattern' | 'barrier'>;
}

export interface QuakeDrill extends DrillBase {
  hazard: 'quake';
  quake: QuakeScenario;
  /** The floor the user is on. */
  floor: number;
}

export interface FireDrill extends DrillBase {
  hazard: 'fire';
  fire: Omit<FireScenario, 'start'>;
  /** Where the fire starts, local metres (the building there). */
  origin: { x: number; y: number };
}

export type Drill = FloodDrill | QuakeDrill | FireDrill;

const FLOOD_HOTLINES = [
  { n: '1784', who: 'ศูนย์ ปภ. (สาธารณภัย)' },
  { n: '1669', who: 'เจ็บป่วยฉุกเฉิน' },
  { n: '1130', who: 'การไฟฟ้านครหลวง (ไฟรั่ว สายไฟขาด)' },
  { n: '1555', who: 'ศูนย์รับแจ้ง กทม.' },
];

const QUAKE_HOTLINES = [
  { n: '1784', who: 'ศูนย์ ปภ. (สาธารณภัย)' },
  { n: '1669', who: 'เจ็บป่วยฉุกเฉิน' },
  { n: '199', who: 'ดับเพลิงและกู้ภัย (คนติดในอาคาร)' },
  { n: '1182', who: 'กรมอุตุนิยมวิทยา (ข่าวแผ่นดินไหว)' },
];

const FIRE_HOTLINES = [
  { n: '199', who: 'ดับเพลิงและกู้ภัย' },
  { n: '1669', who: 'เจ็บป่วยฉุกเฉิน' },
  { n: '1555', who: 'ศูนย์รับแจ้ง กทม. (ขอความช่วยเหลือหลังไฟไหม้)' },
  { n: '1784', who: 'ศูนย์ ปภ. (สาธารณภัย)' },
];

export const drills: Drill[] = [
  {
    id: 'home-dindaeng',
    hazard: 'flood',
    hotlines: FLOOD_HOTLINES,
    disclaimer:
      'ความลึกและเวลาที่น้ำมาเป็นค่าประมาณจากแบบจำลองอย่างง่าย ใช้ฝึกการตัดสินใจ ไม่ใช่การพยากรณ์ คำแนะนำเรียบเรียงจากแนวทางของ ปภ. การไฟฟ้านครหลวง และ กทม.',
    place: 'dindaeng-ratchathewi',
    role: 'คนอยู่บ้าน',
    title: 'คืนฝนหนักที่ดินแดง',
    intro: 'คุณอยู่ทาวน์เฮาส์ 2 ชั้นในซอยใกล้แยกดินแดงกับยายวัย 78 ที่เดินไม่คล่องและต้องกินยาทุกวัน ซอยนี้น้ำขังแทบทุกครั้งที่ฝนตกหนัก',
    goal: 'พาตัวเองและยายผ่านคืนนี้ไปอย่างปลอดภัย และเสียหายให้น้อยที่สุด',
    home: { x: 425, y: 105, label: 'บ้านคุณ' },
    startClock: 17,
    storm: { rain: 100, duration: 3, drain: 60, canal: 50, pattern: 'peak', barrier: false },
    events: [
      {
        id: 'warning',
        trigger: { atHour: 0 },
        title: 'ประกาศเตือนฝนหนัก',
        text: 'กรมอุตุนิยมวิทยาเตือนว่ากรุงเทพฯ จะมีฝนตกหนักถึงหนักมากช่วงเย็นถึงค่ำ ฝนยังไม่ตก คุณมีเวลาราว 1 ชั่วโมงก่อนฝนมา ทำได้ 2 อย่าง',
        pick: 2,
        before: true,
        choices: [
          {
            id: 'bag',
            label: 'เตรียมกระเป๋าฉุกเฉิน: ยาของยาย เอกสารสำคัญใส่ถุงกันน้ำ ไฟฉาย น้ำดื่ม',
            costMin: 20,
            points: { prep: 2, safety: 1 },
            verdict: 'good',
            why: 'ถ้าต้องย้ายขึ้นชั้นบนหรือออกจากบ้าน ของจำเป็นพร้อมอยู่ในใบเดียว ยาประจำตัวของผู้สูงอายุสำคัญที่สุด',
          },
          {
            id: 'phone',
            label: 'ชาร์จมือถือและพาวเวอร์แบงก์ให้เต็ม จดเบอร์ฉุกเฉินไว้',
            costMin: 5,
            points: { prep: 2 },
            verdict: 'good',
            why: 'น้ำท่วมมักทำให้ไฟดับ มือถือคือช่องทางเดียวที่จะรับข่าวและขอความช่วยเหลือ',
          },
          {
            id: 'car',
            label: 'ขับรถไปจอดที่สูง เช่น อาคารจอดรถใกล้บ้าน',
            costMin: 30,
            points: { property: 2 },
            verdict: 'ok',
            why: 'ย้ายรถตอนยังไม่มีน้ำง่ายและปลอดภัยกว่าตอนน้ำขึ้น แต่ใช้เวลานาน ถ้าเลือกอย่างนี้อย่าลืมของจำเป็นของคนก่อน',
          },
          {
            id: 'wait',
            label: 'รอดูก่อน ฝนอาจไม่หนักอย่างที่เตือน',
            costMin: 0,
            points: {},
            verdict: 'bad',
            alone: true,
            why: 'ตอนที่ยังไม่มีน้ำคือช่วงที่เตรียมตัวได้ง่ายและเร็วที่สุด พอน้ำมาแล้วทุกอย่างทำยากขึ้น',
          },
        ],
      },
      {
        id: 'ankle',
        trigger: { homeCm: 10 },
        title: 'น้ำเข้าซอยแล้ว',
        text: 'ฝนยังเทลงมา น้ำในซอยสูงถึงข้อเท้าและขึ้นช้าๆ ชั้นล่างมีตู้เย็น ทีวี และปลั๊กไฟสูงจากพื้นราว 30 ซม.',
        pick: 2,
        choices: [
          {
            id: 'power',
            label: 'สับเบรกเกอร์ตัดไฟชั้นล่าง ตอนที่ตัวและพื้นยังแห้ง',
            costMin: 5,
            points: { safety: 2 },
            verdict: 'good',
            why: 'ไฟดูดเป็นอันตรายร้ายแรงช่วงน้ำท่วม ต้องตัดไฟก่อนน้ำถึงปลั๊ก และทำตอนตัวยังแห้ง ถ้าน้ำถึงแผงไฟแล้วอย่าแตะ ให้โทรแจ้งการไฟฟ้า 1130',
          },
          {
            id: 'lift',
            label: 'ยกของมีค่าและเครื่องใช้ไฟฟ้าขึ้นชั้นบน',
            costMin: 30,
            points: { property: 2 },
            verdict: 'good',
            why: 'ของที่ยกขึ้นที่สูงก่อนน้ำเข้าบ้านแทบไม่เสียหาย แต่ใช้เวลานาน ระหว่างนั้นน้ำขึ้นต่อ',
          },
          {
            id: 'sandbag',
            label: 'วางกระสอบทรายกันหน้าประตู',
            costMin: 20,
            points: { property: 1 },
            verdict: 'ok',
            why: 'ชะลอน้ำเข้าบ้านได้เมื่อน้ำไม่สูงมาก แต่ถ้าน้ำในซอยสูงกว่ากระสอบก็กันไม่อยู่',
          },
          {
            id: 'film',
            label: 'ออกไปถ่ายคลิปน้ำท่วมที่ปากซอย',
            costMin: 20,
            points: { safety: -1 },
            verdict: 'bad',
            why: 'ใต้น้ำขุ่นมองไม่เห็นฝาท่อที่เปิดอยู่หรือหลุม และเสียเวลาที่ควรใช้เตรียมบ้าน',
          },
        ],
      },
      {
        id: 'shin',
        trigger: { homeCm: 30 },
        title: 'น้ำสูงถึงหน้าแข้ง',
        text: 'น้ำในซอยสูงราวหน้าแข้งและยังขึ้นต่อ ฝนยังไม่หยุด ยายเริ่มกังวล จะทำอย่างไรต่อ',
        pick: 1,
        choices: [
          {
            id: 'upstairs',
            label: 'พายายขึ้นชั้นบน พร้อมยา มือถือ และไฟฉาย แล้วติดตามประกาศ',
            costMin: 10,
            points: { safety: 2 },
            verdict: 'good',
            why: 'น้ำท่วมจากฝนในเมืองมักลดลงในไม่กี่ชั่วโมง บ้านที่มีชั้นบนจึงเป็นที่ปลอดภัย การไม่ลุยน้ำโดยไม่จำเป็นช่วยเลี่ยงไฟดูดและการตกท่อ',
            note: (c) =>
              c.has('bag')
                ? 'กระเป๋าที่เตรียมไว้ทำให้ขึ้นไปได้ทันที ยาของยายอยู่ครบ'
                : 'แต่คุณไม่ได้เตรียมกระเป๋าไว้ ต้องลงไปหายาของยายชั้นล่างในน้ำ',
          },
          {
            id: 'walk',
            label: 'พายายเดินลุยน้ำไปโรงพยาบาลที่ใกล้ที่สุด',
            costMin: 0,
            points: { safety: 0 },
            verdict: 'ok',
            route: true,
            why: 'ทำเมื่อจำเป็นจริงเท่านั้น เช่น ยายป่วยต้องพบแพทย์ การลุยน้ำเสี่ยงฝาท่อเปิดและไฟรั่ว ถ้าต้องไปให้โทร 1669 ขอรถพยาบาลหรือ 1784 ขอความช่วยเหลือแทน',
          },
          {
            id: 'drive',
            label: 'ขับรถพายายออกไปพักที่อื่น',
            costMin: 0,
            points: { safety: -2, property: -1 },
            verdict: 'bad',
            why: 'น้ำลึกราว 30 ซม. ทำให้รถเก๋งเริ่มลอยและเครื่องดับกลางน้ำได้ คนติดอยู่ในรถกลางน้ำอันตรายกว่าอยู่บ้านชั้นบน',
            note: (c) => (c.has('car') ? 'และรถที่คุณย้ายไปจอดที่สูงไว้ ต้องลุยน้ำไปเอา' : null),
          },
        ],
      },
      {
        id: 'wire',
        trigger: { atHour: 2.6 },
        title: 'สายไฟห้อยลงน้ำ',
        text: 'มีคนตะโกนว่าสายไฟขาดห้อยลงน้ำที่ปากซอย และมีคนกำลังจะเดินผ่าน',
        pick: 1,
        choices: [
          {
            id: 'report',
            label: 'ตะโกนเตือนให้คนออกห่าง แล้วโทรแจ้งการไฟฟ้านครหลวง 1130',
            costMin: 5,
            points: { safety: 2 },
            verdict: 'good',
            why: 'ไฟฟ้ารั่วในน้ำมองไม่เห็น การเตือนคนรอบข้างและให้การไฟฟ้ามาตัดไฟคือสิ่งที่ช่วยได้จริง',
          },
          {
            id: 'stick',
            label: 'หาไม้ไปเขี่ยสายไฟออกจากทางเดิน',
            costMin: 15,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'คุณต้องลุยน้ำที่อาจมีไฟรั่วเข้าไปใกล้สายไฟ และไม้ที่เปียกนำไฟฟ้าได้ งานนี้ต้องให้เจ้าหน้าที่ทำ',
          },
          {
            id: 'ignore',
            label: 'ไม่ยุ่ง ปล่อยให้คนอื่นจัดการ',
            costMin: 0,
            points: {},
            verdict: 'bad',
            why: 'คนที่เดินผ่านไม่รู้ว่ามีไฟรั่ว การเตือนและโทรแจ้งใช้เวลาไม่กี่นาทีแต่ช่วยชีวิตคนได้',
          },
        ],
      },
      {
        id: 'recede',
        trigger: { atHour: 5.4 },
        title: 'ฝนหยุด น้ำเริ่มลด',
        text: 'ฝนหยุดแล้ว น้ำในซอยค่อยๆ ลด แต่พื้นชั้นล่างยังเปียกและมีโคลน',
        pick: 1,
        choices: [
          {
            id: 'check',
            label: 'รอให้พื้นและปลั๊กแห้ง ให้ช่างตรวจระบบไฟก่อนเปิดไฟชั้นล่าง',
            costMin: 0,
            points: { safety: 2, property: 1 },
            verdict: 'good',
            why: 'ปลั๊กและสายไฟที่เคยจมน้ำอาจรั่วหรือช็อตได้แม้น้ำลดแล้ว ควรให้แห้งและตรวจก่อนเปิดใช้',
          },
          {
            id: 'switchon',
            label: 'เปิดเบรกเกอร์ทันที จะได้ใช้ปั๊มดูดน้ำและเปิดไฟทำความสะอาด',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'เปิดไฟตอนพื้นยังเปียกและปลั๊กยังชื้นเสี่ยงไฟดูดและไฟช็อต',
            note: (c) => (c.has('power') ? null : 'ยิ่งไฟชั้นล่างไม่ได้ตัดไว้ตั้งแต่แรก ปลั๊กที่จมน้ำอาจมีไฟอยู่แล้ว'),
          },
          {
            id: 'wade',
            label: 'ลงไปเดินดูความเสียหายรอบซอยทันที',
            costMin: 0,
            points: { safety: -1 },
            verdict: 'bad',
            why: 'น้ำที่เพิ่งลดยังมีเศษแก้ว ตะปู และเชื้อโรค ถ้าต้องเดินให้ใส่รองเท้าบูทยาง และล้างแผลทันทีถ้าโดนบาด',
          },
        ],
      },
    ],
  },
  {
    id: 'office-siam-quake',
    hazard: 'quake',
    hotlines: QUAKE_HOTLINES,
    disclaimer:
      'แรงสั่นเป็นค่าประมาณจากความสูงของตึกเท่านั้น ไม่ใช่การประเมินอาคารจริง ใช้ฝึกการตัดสินใจ คำแนะนำเรียบเรียงจากแนวทาง "หมอบ ป้องกัน ยึด" ของ ปภ. และกรมอุตุนิยมวิทยา',
    place: 'pathumwan-siam',
    role: 'คนทำงานออฟฟิศ',
    title: 'บ่ายวันที่ตึกโยก',
    intro:
      'บ่ายวันศุกร์ คุณทำงานอยู่ชั้น 20 ของตึกสำนักงาน 30 ชั้นย่านสยาม ในห้องมีโต๊ะทำงาน ตู้เอกสารสูง และผนังกระจกรอบด้าน จู่ๆ น้ำในแก้วบนโต๊ะก็เริ่มกระเพื่อม',
    goal: 'ปลอดภัยทั้งตอนตึกโยกและหลังหยุดสั่น ออกจากตึกได้อย่างปลอดภัย และไม่ทำให้คนอื่นเสี่ยงเพิ่ม',
    home: { x: -9, y: 147, label: 'ออฟฟิศคุณ ชั้น 20' },
    startClock: 13 + 20 / 60,
    quake: QUAKE_PRESETS[0] as QuakeScenario,
    floor: 20,
    events: [
      {
        id: 'sway',
        trigger: { atSec: 3 },
        title: 'ตึกเริ่มโยก',
        text: 'โคมไฟบนเพดานแกว่ง พื้นโยกช้าๆ ไปมาจนเดินตรงยาก เพื่อนร่วมงานบางคนวิ่งไปทางลิฟต์',
        pick: 1,
        choices: [
          {
            id: 'drop',
            label: 'หมอบลงใต้โต๊ะ ป้องกันศีรษะและคอ แล้วจับขาโต๊ะไว้',
            costMin: 0,
            points: { safety: 3 },
            verdict: 'good',
            why: '"หมอบ ป้องกัน ยึด" กันของตกใส่และกันล้มระหว่างที่พื้นโยก ตึกสูงออกแบบให้โยกได้ อันตรายส่วนใหญ่ตอนนี้มาจากของที่ตกหล่นและการล้ม',
          },
          {
            id: 'lift',
            label: 'วิ่งไปขึ้นลิฟต์ลงไปข้างล่างให้เร็วที่สุด',
            costMin: 0,
            points: { safety: -3 },
            verdict: 'bad',
            why: 'ลิฟต์อาจหยุดค้างระหว่างชั้นหรือไฟดับตอนตึกโยก ทำให้ติดอยู่ข้างใน ห้ามใช้ลิฟต์ทั้งตอนสั่นและหลังสั่นจนกว่าจะตรวจแล้ว',
          },
          {
            id: 'stairs',
            label: 'วิ่งลงบันไดหนีไฟทันทีทั้งที่ตึกยังโยก',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'บันไดตอนตึกโยกทำให้ล้มง่าย และคนจำนวนมากวิ่งพร้อมกันอาจเบียดกันจนบาดเจ็บ ให้อยู่กับที่จนหยุดสั่นก่อน',
          },
          {
            id: 'window',
            label: 'เดินไปที่ผนังกระจกเพื่อดูข้างนอกและถ่ายคลิป',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'กระจกอาจร้าวหรือแตกเมื่อกรอบบิดตัว และตรงนั้นไม่มีอะไรให้ยึดถ้าพื้นโยกแรงขึ้น',
          },
        ],
      },
      {
        id: 'still',
        trigger: { atSec: 25 },
        title: 'ยังโยกไม่หยุด',
        text: 'ผ่านไปเกือบครึ่งนาที ตึกยังโยกไปมา แฟ้มบนตู้สูงเริ่มร่วง มีเสียงผนังลั่น',
        pick: 2,
        choices: [
          {
            id: 'stay',
            label: 'อยู่ในท่าเดิมใต้โต๊ะจนกว่าจะหยุดสั่นจริง',
            costMin: 0,
            points: { safety: 2 },
            verdict: 'good',
            why: 'แผ่นดินไหวที่อยู่ไกลสั่นได้นานเป็นนาที และตึกสูงยังโยกต่ออีกพักหลังพื้นหยุดสั่น ออกจากที่หลบเร็วเกินไปเสี่ยงโดนของตก',
            note: (c) => (c.has('drop') ? null : 'ถ้ายังไม่ได้หลบใต้โต๊ะ ให้ย่อตัวลงตรงที่อยู่แล้วป้องกันศีรษะทันที'),
          },
          {
            id: 'away',
            label: 'ถ้าไม่มีโต๊ะ ให้ย่อตัวชิดผนังด้านใน ห่างจากกระจกและตู้สูง',
            costMin: 0,
            points: { safety: 1, prep: 1 },
            verdict: 'good',
            why: 'ผนังด้านในอยู่ห่างจากกระจกและของที่ล้มใส่ได้ เป็นที่หลบรองลงมาเมื่อไม่มีโต๊ะแข็งแรง',
          },
          {
            id: 'call',
            label: 'โทรหาครอบครัวทันทีขณะหลบอยู่',
            costMin: 0,
            points: {},
            verdict: 'ok',
            why: 'ติดต่อครอบครัวได้ แต่ช่วงแรกสายมักเต็ม ใช้มือข้างหนึ่งยึดที่หลบไว้ และส่งข้อความสั้นๆ หลังหยุดสั่นจะติดง่ายกว่าโทร',
          },
          {
            id: 'door',
            label: 'ลุกไปเปิดประตูทางหนีไฟค้างไว้ กันประตูติด',
            costMin: 0,
            points: { safety: -1 },
            verdict: 'ok',
            why: 'ประตูอาจติดได้ถ้ากรอบบิด แต่การลุกเดินตอนตึกยังโยกเสี่ยงล้ม ให้คนที่อยู่ใกล้ประตูที่สุดทำเมื่อทำได้อย่างปลอดภัย',
          },
        ],
      },
      {
        id: 'stopped',
        trigger: { atSec: 86 },
        title: 'หยุดสั่นแล้ว',
        text: 'ตึกหยุดโยก ผนังข้างห้องประชุมมีรอยร้าว ฝ้าบางแผ่นหล่นลงมา มีประกาศให้ทุกคนออกจากอาคารทางบันไดหนีไฟ',
        pick: 2,
        choices: [
          {
            id: 'grab',
            label: 'ใส่รองเท้า หยิบมือถือกับกระเป๋าที่อยู่ใกล้ตัว ใช้เวลาไม่เกิน 1 นาที',
            costMin: 1,
            points: { prep: 2 },
            verdict: 'good',
            why: 'พื้นอาจมีเศษกระจกและฝ้า รองเท้าและมือถือจำเป็นระหว่างลงบันไดและใช้ติดต่อคนอื่น แต่ไม่ควรเสียเวลาเก็บของอื่น',
          },
          {
            id: 'walkdown',
            label: 'ลงบันไดหนีไฟ เดินชิดราว ไม่วิ่ง ไม่ผลัก',
            costMin: 12,
            points: { safety: 3 },
            verdict: 'good',
            why: 'บันไดคือทางลงที่ปลอดภัยที่สุด 20 ชั้นใช้เวลาราว 10–15 นาทีเมื่อคนเยอะ ถ้ามีอาฟเตอร์ช็อกระหว่างทาง ให้หยุด ย่อตัว และจับราวไว้',
          },
          {
            id: 'lift2',
            label: 'รอลิฟต์ เพราะลงบันได 20 ชั้นเหนื่อยเกินไป',
            costMin: 0,
            points: { safety: -3 },
            verdict: 'bad',
            alone: true,
            why: 'หลังแผ่นดินไหวลิฟต์อาจเสียหาย หรือหยุดกะทันหันเมื่อเกิดอาฟเตอร์ช็อก ไม่ควรใช้จนกว่าช่างจะตรวจแล้ว ถ้าเดินไม่ไหวให้บอกเจ้าหน้าที่อาคารเพื่อช่วยพาลง',
          },
          {
            id: 'work',
            label: 'ทำงานต่อ เพราะหยุดสั่นแล้วและตึกไม่ได้พัง',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            alone: true,
            why: 'รอยร้าวและฝ้าที่หล่นบอกว่าต้องตรวจอาคารก่อน และอาฟเตอร์ช็อกอาจตามมา เมื่อมีประกาศให้ออก ทุกคนต้องออก',
          },
        ],
      },
      {
        id: 'outside',
        trigger: { atSec: 86 },
        title: 'ลงมาถึงข้างล่าง',
        text: 'หน้าอาคารมีคนยืนออกันใต้กันสาดและริมตึก บางคนคุยกันว่าจะกลับขึ้นไปเอาโน้ตบุ๊ก',
        pick: 1,
        choices: [
          {
            id: 'assembly',
            label: 'ไปจุดรวมพลในที่โล่ง ห่างจากตัวอาคาร ป้ายโฆษณา และสายไฟ แล้วรายงานตัวกับหัวหน้า',
            costMin: 5,
            points: { safety: 3, prep: 1 },
            verdict: 'good',
            why: 'กระจกและชิ้นส่วนอาคารหล่นจากที่สูงได้ไกลจากตัวตึก การรายงานตัวทำให้รู้ว่ายังมีใครติดอยู่ข้างในหรือไม่',
          },
          {
            id: 'awning',
            label: 'ยืนหลบแดดใต้กันสาดหน้าตึกไปก่อน',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'ใต้กันสาดและริมตึกคือจุดที่กระจกและเศษปูนหล่นลงมามากที่สุด',
          },
          {
            id: 'back',
            label: 'กลับขึ้นไปเอาโน้ตบุ๊ก ใช้เวลาไม่นาน',
            costMin: 0,
            points: { safety: -3 },
            verdict: 'bad',
            why: 'ห้ามกลับเข้าอาคารจนกว่าเจ้าหน้าที่หรือวิศวกรจะตรวจแล้วว่าปลอดภัย อาฟเตอร์ช็อกเกิดได้ทุกเมื่อ',
          },
          {
            id: 'leave',
            label: 'กลับบ้านเลยโดยไม่บอกใคร',
            costMin: 0,
            points: {},
            verdict: 'ok',
            why: 'ออกห่างจากตึกได้ แต่ถ้าไม่รายงานตัว เพื่อนร่วมงานอาจคิดว่าคุณยังติดอยู่ข้างใน และเจ้าหน้าที่อาจต้องเสี่ยงขึ้นไปหา',
          },
        ],
      },
      {
        id: 'rumour',
        trigger: { atSec: 86 },
        title: 'ข่าวในไลน์',
        text: 'มีข้อความส่งต่อกันว่า "จะเกิดแผ่นดินไหวใหญ่กว่าเดิมตอน 16:00 ให้รีบออกจากกรุงเทพฯ" ระหว่างนั้นพื้นยังสั่นเบาๆ เป็นระยะ',
        pick: 2,
        choices: [
          {
            id: 'check',
            label: 'ตรวจข่าวจากกรมอุตุนิยมวิทยาและ ปภ. โดยตรง และไม่ส่งต่อข้อความ',
            costMin: 0,
            points: { prep: 2, safety: 1 },
            verdict: 'good',
            why: 'ยังไม่มีใครบอกเวลาที่จะเกิดแผ่นดินไหวล่วงหน้าได้ ข้อความที่ระบุเวลาแน่นอนจึงเป็นข่าวลือ ติดตามจากหน่วยงานโดยตรง',
          },
          {
            id: 'after',
            label: 'เตรียมรับอาฟเตอร์ช็อก ถ้าสั่นอีกให้หมอบ ป้องกัน ยึด และอยู่ห่างจากตึก',
            costMin: 0,
            points: { safety: 2 },
            verdict: 'good',
            why: 'อาฟเตอร์ช็อกเกิดได้หลายวันหลังเหตุหลัก ส่วนใหญ่เบากว่า แต่อาจทำให้ส่วนที่เสียหายแล้วหล่นลงมา',
          },
          {
            id: 'forward',
            label: 'ส่งต่อข้อความให้ทุกกลุ่มไว้ก่อน เผื่อเป็นเรื่องจริง',
            costMin: 0,
            points: { prep: -1 },
            verdict: 'bad',
            why: 'ข่าวลือทำให้คนตื่นตระหนก รถติด และอาจทำให้คนทิ้งที่ปลอดภัยไปอยู่ในที่ที่เสี่ยงกว่า',
          },
          {
            id: 'reenter',
            label: 'กลับเข้าตึกตอนนี้ เพราะดูแล้วเสาไม่มีรอยร้าว',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'ความเสียหายสำคัญอาจมองไม่เห็นจากภายนอก ต้องรอวิศวกรหรือฝ่ายอาคารตรวจและประกาศว่าเข้าได้',
          },
        ],
      },
    ],
  },
  {
    id: 'home-khlongtoei-fire',
    hazard: 'fire',
    hotlines: FIRE_HOTLINES,
    disclaimer:
      'เวลาที่ไฟลามเป็นค่าประมาณจากระยะห่างระหว่างบ้าน ลม และฤดู ไม่รู้วัสดุจริงของแต่ละหลัง ใช้ฝึกการตัดสินใจ ไม่ใช่การประเมินความเสี่ยงของชุมชนจริง คำแนะนำเรียบเรียงจากแนวทางของ ปภ. และสำนักป้องกันและบรรเทาสาธารณภัย กทม.',
    place: 'khlongtoei',
    role: 'คนในชุมชน',
    title: 'ได้กลิ่นควันตอนตีสอง',
    intro:
      'คุณอยู่บ้านไม้สองชั้นในซอยแคบของชุมชนคลองเตย กับแม่และลูกวัย 6 ขวบ บ้านในซอยปลูกชิดกันจนแทบไม่มีช่องว่าง หน้าแล้งลมพัดมาจากทางตะวันออกเฉียงเหนือ',
    goal: 'พาทุกคนในบ้านออกมาอย่างปลอดภัย และช่วยให้เจ้าหน้าที่ดับไฟได้เร็วขึ้นโดยไม่ทำให้ตัวเองเสี่ยง',
    home: { x: 347, y: 171, label: 'บ้านคุณ' },
    startClock: 2,
    fire: { windFrom: 45, windMs: 3, dry: true, truck: 'big', truckMin: 15 },
    origin: { x: 378.85, y: 144.95 },
    events: [
      {
        id: 'smell',
        trigger: { atMin: 1 },
        title: 'ได้กลิ่นควัน',
        text: 'คุณสะดุ้งตื่นเพราะกลิ่นควันและเสียงคนตะโกนว่าไฟไหม้ เห็นแสงสีส้มอยู่ทางท้ายซอย แม่กับลูกยังหลับอยู่',
        pick: 1,
        choices: [
          {
            id: 'wake',
            label: 'ปลุกทุกคนในบ้าน ตะโกนบอกบ้านข้างๆ แล้วพากันออกทันที',
            costMin: 1,
            points: { safety: 3 },
            verdict: 'good',
            why: 'บ้านไม้ที่ปลูกชิดกันทำให้ไฟลามได้หลายหลังในไม่กี่นาที เวลาช่วงแรกมีค่าที่สุด ให้ใช้ไปกับการพาคนออก',
          },
          {
            id: 'look',
            label: 'เดินไปดูก่อนว่าไฟอยู่ตรงไหน ไกลแค่ไหน',
            costMin: 3,
            points: { safety: -1 },
            verdict: 'ok',
            why: 'ไฟที่ดูไกลอาจมาถึงเร็วกว่าที่คิด และระหว่างนั้นคนในบ้านยังหลับอยู่ ปลุกทุกคนก่อน แล้วค่อยดูทางหนีระหว่างออกจากบ้าน',
          },
          {
            id: 'pack',
            label: 'เก็บเงิน ทอง เอกสาร และของมีค่าใส่กระเป๋าก่อน',
            costMin: 6,
            points: { safety: -2, property: 1 },
            verdict: 'bad',
            why: 'ทุกนาทีที่ใช้เก็บของ ไฟและควันเข้าใกล้อีก ของที่ควรหยิบมีแค่ที่อยู่ใกล้มือ เช่น มือถือ ถ้าเตรียมกระเป๋าฉุกเฉินไว้ก่อนจะหยิบได้ทันที',
          },
          {
            id: 'call-first',
            label: 'โทร 199 ก่อน แล้วค่อยปลุกคนในบ้าน',
            costMin: 2,
            points: { prep: 1 },
            verdict: 'ok',
            why: 'การแจ้ง 199 สำคัญ แต่ควรปลุกคนในบ้านและออกมาก่อน แล้วโทรระหว่างทางหรือให้คนที่ออกมาแล้วโทร คนในชุมชนมักแจ้งพร้อมกันหลายสายอยู่แล้ว',
          },
        ],
      },
      {
        id: 'smoke',
        trigger: { atMin: 4 },
        title: 'ควันเข้าบ้าน',
        text: 'ควันดำลอยเข้ามาทางช่องลมจนหายใจลำบาก ทางหน้าบ้านควันหนา ส่วนประตูหลังบ้านเปิดออกไปอีกซอยหนึ่ง',
        pick: 2,
        choices: [
          {
            id: 'crawl',
            label: 'ก้มต่ำหรือคลานใต้ควัน ใช้ผ้าปิดจมูกและปาก',
            costMin: 0,
            points: { safety: 2 },
            verdict: 'good',
            why: 'ควันร้อนและก๊าซพิษลอยขึ้นข้างบน อากาศใกล้พื้นยังพอหายใจได้ คนที่เสียชีวิตจากไฟไหม้ส่วนใหญ่สำลักควัน ไม่ใช่ถูกไฟ',
          },
          {
            id: 'door',
            label: 'ใช้หลังมือแตะประตูก่อนเปิด ถ้าร้อนให้ไปใช้อีกทาง',
            costMin: 0,
            points: { safety: 2 },
            verdict: 'good',
            why: 'ประตูที่ร้อนแปลว่ามีไฟอยู่อีกด้าน เปิดออกไปอาจเจอเปลวไฟพุ่งเข้ามา ใช้หลังมือเพราะถ้าร้อนจัดฝ่ามือจะยังใช้งานได้',
          },
          {
            id: 'upstairs',
            label: 'พาลูกขึ้นชั้นบนรอให้ควันจางก่อน',
            costMin: 0,
            points: { safety: -3 },
            verdict: 'bad',
            why: 'ควันและความร้อนลอยขึ้นข้างบน ชั้นบนของบ้านไม้จึงอันตรายที่สุด และไฟอาจปิดทางลงจนออกไม่ได้',
          },
          {
            id: 'run',
            label: 'ยืนวิ่งฝ่าควันออกทางหน้าบ้านให้เร็วที่สุด',
            costMin: 0,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'ควันระดับยืนร้อนและมีก๊าซพิษ หายใจเข้าไปไม่กี่ครั้งอาจหมดสติ และในควันหนามองไม่เห็นทาง',
          },
        ],
      },
      {
        id: 'alley',
        trigger: { atMin: 8 },
        title: 'ออกมาถึงซอย',
        text: 'ซอยกว้างแค่เมตรกว่า คนวิ่งสวนกันไปมา ลมพัดควันมาทางบ้านคุณ',
        pick: 2,
        choices: [
          {
            id: 'upwind',
            label: 'พาครอบครัวไปทางถนนใหญ่ ด้านที่ลมพัดมา ไม่ใช่ด้านที่ควันลอยไป',
            costMin: 3,
            points: { safety: 2 },
            verdict: 'good',
            why: 'ไฟลามไปตามทิศลม ด้านเหนือลมจึงปลอดภัยกว่าและควันน้อยกว่า ถนนใหญ่ยังเป็นที่ที่เจ้าหน้าที่จะมาถึงก่อน',
          },
          {
            id: 'call',
            label: 'โทร 199 บอกชื่อชุมชน ซอย จุดสังเกตใกล้ๆ และว่ายังมีคนติดอยู่หรือไม่',
            costMin: 1,
            points: { prep: 2 },
            verdict: 'good',
            why: 'ข้อมูลที่ชัดช่วยให้เจ้าหน้าที่หาทางเข้าได้เร็ว ซอยในชุมชนมักไม่มีชื่อในแผนที่ จุดสังเกตอย่างวัด โรงเรียน หรือร้านค้าจึงสำคัญ',
          },
          {
            id: 'bike',
            label: 'กลับเข้าไปเข็นมอเตอร์ไซค์ออกมาจากใต้ถุนบ้าน',
            costMin: 4,
            points: { safety: -2, property: 1 },
            verdict: 'bad',
            why: 'กลับเข้าไปใกล้ไฟเพื่อเอาของเสี่ยงติดอยู่ในควัน และมอเตอร์ไซค์ที่เข็นออกมามักกลายเป็นของขวางซอยที่รถดับเพลิงและสายดับเพลิงต้องผ่าน',
          },
          {
            id: 'hose',
            label: 'เอาสายยางในบ้านฉีดน้ำใส่หลังคาบ้านตัวเอง',
            costMin: 5,
            points: { safety: -1, property: 1 },
            verdict: 'ok',
            why: 'สายยางบ้านดับไฟตอนเพิ่งเริ่มได้ แต่หยุดไฟที่ลุกหลายหลังแล้วไม่ได้ และทำให้คุณอยู่ใกล้ไฟนานเกินไป',
          },
        ],
      },
      {
        id: 'gas',
        trigger: { atMin: 12 },
        title: 'ถังแก๊สในบ้าน',
        text: 'เพื่อนบ้านตะโกนถามว่าบ้านคุณมีถังแก๊สหุงต้ม จะกลับไปปิดวาล์วหรือยกออกมาไหม ไฟใกล้บ้านคุณเข้ามาเรื่อยๆ',
        pick: 1,
        choices: [
          {
            id: 'tell',
            label: 'ไม่กลับเข้าไป แต่บอกเจ้าหน้าที่ว่าบ้านไหนมีถังแก๊สอยู่ตรงไหน',
            costMin: 1,
            points: { safety: 2, prep: 1 },
            verdict: 'good',
            why: 'เจ้าหน้าที่ต้องรู้ว่ามีถังแก๊สตรงไหนเพื่อฉีดน้ำหล่อเย็นและกันคนออกห่าง การปิดวาล์วทำได้เฉพาะตอนออกจากบ้านครั้งแรกถ้าอยู่ใกล้มือ',
          },
          {
            id: 'valve',
            label: 'วิ่งกลับไปปิดวาล์ว ใช้เวลาไม่ถึงนาที',
            costMin: 3,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'กลับเข้าบ้านตอนไฟใกล้แล้วเสี่ยงติดอยู่ข้างในเพราะควันมาเร็วกว่าที่คิด ไม่มีถังแก๊สใบไหนคุ้มกับชีวิต',
          },
          {
            id: 'carry',
            label: 'ยกถังแก๊สออกมาวางไว้ในซอย',
            costMin: 4,
            points: { safety: -3 },
            verdict: 'bad',
            why: 'ถังที่โดนความร้อนแล้วอาจระเบิดได้ และถังที่วางในซอยขวางทั้งทางหนีของคนอื่นและทางลากสายดับเพลิง',
          },
          {
            id: 'splash',
            label: 'สาดน้ำใส่ถังแก๊สจากนอกบ้าน',
            costMin: 3,
            points: { safety: -1 },
            verdict: 'ok',
            why: 'ตั้งใจดี แต่น้ำไม่กี่ถังทำให้ถังเย็นไม่พอ และทำให้คุณอยู่ใกล้ไฟ ปล่อยให้เจ้าหน้าที่ที่มีสายฉีดและชุดป้องกันทำ',
          },
        ],
      },
      {
        id: 'engine',
        trigger: { atMin: 16 },
        title: 'รถดับเพลิงมาถึงปากซอย',
        text: 'รถดับเพลิงคันใหญ่ต้องจอดที่ถนนใหญ่เพราะเข้าซอยไม่ได้ ในซอยยังมีมอเตอร์ไซค์และรถเข็นจอดขวาง เจ้าหน้าที่ต้องลากสายเข้าไปเกือบร้อยเมตร',
        pick: 2,
        choices: [
          {
            id: 'clear',
            label: 'ช่วยกันย้ายมอเตอร์ไซค์และรถเข็นตรงปากซอยที่ยังห่างไฟออก ให้สายดับเพลิงผ่าน',
            costMin: 3,
            points: { prep: 2 },
            verdict: 'good',
            why: 'ซอยที่โล่งทำให้เจ้าหน้าที่ลากสายเข้าไปถึงไฟได้เร็วขึ้นหลายนาที ทำเฉพาะช่วงที่ยังห่างไฟและไม่ขวางเจ้าหน้าที่',
          },
          {
            id: 'inform',
            label: 'บอกเจ้าหน้าที่ว่าใครยังไม่ออกมา และทางเข้าไปถึงไฟทางไหนสั้นที่สุด',
            costMin: 2,
            points: { safety: 2, prep: 1 },
            verdict: 'good',
            why: 'คนในชุมชนรู้ทางในซอยดีกว่าใคร ข้อมูลว่ามีคนติดอยู่ที่ไหนช่วยให้เจ้าหน้าที่ค้นหาและช่วยได้ทันเวลา',
          },
          {
            id: 'film',
            label: 'ยืนถ่ายคลิปลงโซเชียลที่ปากซอย',
            costMin: 0,
            points: { prep: -1 },
            verdict: 'bad',
            why: 'คนที่ยืนดูที่ปากซอยขวางทางเจ้าหน้าที่และรถพยาบาล และอยู่ใต้ควันที่ลมพัดมา',
          },
          {
            id: 'drag',
            label: 'อาสาลากสายดับเพลิงเข้าไปใกล้ไฟเองทั้งที่ไม่มีชุดป้องกัน',
            costMin: 3,
            points: { safety: -2 },
            verdict: 'bad',
            why: 'ความร้อนใกล้ไฟที่ลุกหลายหลังทำให้บาดเจ็บได้โดยไม่ต้องโดนเปลวไฟ ช่วยได้ดีกว่าด้วยการบอกทางและเคลียร์ซอยที่ยังปลอดภัย',
          },
        ],
      },
      {
        id: 'after',
        trigger: { atMin: 55 },
        title: 'ไฟรอบบ้านคุณมอดแล้ว',
        text: 'บ้านแถวซอยของคุณไหม้จนมอด ยังมีควันกรุ่นจากซาก และไฟยังลามอยู่อีกฝั่งของชุมชน หลายครอบครัวมารวมกันที่ลานวัดใกล้ๆ',
        pick: 2,
        choices: [
          {
            id: 'wait',
            label: 'รอเจ้าหน้าที่บอกว่าปลอดภัยก่อนกลับเข้าไปดูบ้าน',
            costMin: 0,
            points: { safety: 2 },
            verdict: 'good',
            why: 'ไม้และสังกะสีที่ไหม้แล้วอาจพังลงมา และถ่านใต้ซากยังร้อนพอจะลุกขึ้นใหม่ได้หลายชั่วโมง',
          },
          {
            id: 'register',
            label: 'ไปลงชื่อที่จุดช่วยเหลือของเขตหรือชุมชน แจ้งจำนวนคนในบ้านและสิ่งที่ต้องการ',
            costMin: 10,
            points: { prep: 2 },
            verdict: 'good',
            why: 'รายชื่อช่วยให้รู้ว่าทุกคนออกมาครบ และเป็นหลักฐานขอความช่วยเหลือจากเขตและหน่วยงาน เช่น ที่พักชั่วคราว อาหาร และเงินช่วยเหลือ',
          },
          {
            id: 'dig',
            label: 'เข้าไปคุ้ยหาของในซากบ้านทันที',
            costMin: 15,
            points: { safety: -2, property: 1 },
            verdict: 'bad',
            why: 'ซากที่ยังร้อนและโครงที่อาจถล่มทำให้บาดเจ็บหลังไฟดับได้บ่อย รอให้เจ้าหน้าที่ตรวจก่อน',
          },
          {
            id: 'rumour',
            label: 'ส่งต่อข้อความว่ามีคนวางเพลิง ทั้งที่ยังไม่มีใครยืนยัน',
            costMin: 0,
            points: { prep: -1 },
            verdict: 'bad',
            why: 'ข่าวลือหลังไฟไหม้ทำให้คนในชุมชนทะเลาะกันและไม่ไว้ใจกัน สาเหตุจะรู้หลังเจ้าหน้าที่ตรวจที่เกิดเหตุ',
          },
        ],
      },
    ],
  },
];

export const findDrill = (id: string | null) => drills.find((d) => d.id === id) ?? null;
export function drillFor(place: string, hazard: 'quake'): QuakeDrill | null;
export function drillFor(place: string, hazard: 'fire'): FireDrill | null;
export function drillFor(place: string, hazard?: 'flood'): FloodDrill | null;
export function drillFor(place: string, hazard: DrillHazard = 'flood'): Drill | null {
  return drills.find((d) => d.place === place && d.hazard === hazard) ?? null;
}

/** "17:57" from storm hours. */
export function clockAt(d: Drill, hours: number): string {
  const total = Math.round((d.startClock + hours) * 60);
  const h = Math.floor(total / 60) % 24;
  return `${String(h).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Whether `ev` should fire now. */
export function due(ev: DrillEvent, hours: number, homeCm: number): boolean {
  const t = ev.trigger;
  return 'atHour' in t ? hours >= t.atHour : 'homeCm' in t ? homeCm >= t.homeCm : false;
}

/**
 * Points of the ideal run, the yardstick for the summary. Per event it takes the `pick` choices a
 * careful person would make (people first: safety counts most, then preparation, then belongings),
 * so a perfect run scores full marks even where the best choices give up some belongings.
 */
export function maxPoints(d: Drill): Record<Score, number> {
  const out: Record<Score, number> = { safety: 0, property: 0, prep: 0 };
  const worth = (c: DrillChoice) => (c.points.safety ?? 0) * 3 + (c.points.prep ?? 0) * 2 + (c.points.property ?? 0);
  for (const ev of d.events) {
    const best = [...ev.choices].sort((a, b) => worth(b) - worth(a)).slice(0, ev.pick);
    for (const c of best) for (const k of Object.keys(out) as Score[]) out[k] += Math.max(0, c.points[k] ?? 0);
  }
  return out;
}

export type Level = 'good' | 'fair' | 'more';
export const LEVEL_LABEL: Record<Level, string> = { good: 'ดี', fair: 'พอใช้', more: 'ควรฝึกเพิ่ม' };

export function levelOf(got: number, max: number): Level {
  const r = max > 0 ? got / max : 1;
  return r >= 0.8 ? 'good' : r >= 0.5 ? 'fair' : 'more';
}
