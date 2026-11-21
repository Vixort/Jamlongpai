import type { SimState } from './model';

/**
 * Short challenges. Each sets a storm, gives a few tools, and is judged against the same storm
 * with nothing placed (computed alongside, as the chart's dashed line), so the goal is fair for
 * every place. The targets were checked by running the model: both places can make it.
 */
export interface Mission {
  id: string;
  title: string;
  brief: string;
  hint: string;
  setup: Pick<SimState, 'rain' | 'duration' | 'drain' | 'canal' | 'pattern' | 'barrier'>;
  maxTools: number;
  goal: { kind: 'peakDrop'; cm: number; text: string } | { kind: 'dryByEnd'; cm: number; text: string };
}

export const missions: Mission[] = [
  {
    id: 'lower-peak',
    title: 'ลดน้ำที่จุดต่ำ',
    brief: 'ฝน 100 มม./ชม. นาน 2 ชม. ทำให้น้ำที่จุดต่ำสุดตลอดพายุลดลงอย่างน้อย 6 ซม. จากที่ไม่ทำอะไรเลย',
    hint: 'น้ำไหลมารวมที่จุดต่ำ ลองวางเครื่องสูบน้ำรอบๆ จุดนั้น หรือใช้กระสอบทรายกั้นทางน้ำเข้า',
    setup: { rain: 100, duration: 2, drain: 60, canal: 40, pattern: 'peak', barrier: false },
    maxTools: 6,
    goal: { kind: 'peakDrop', cm: 6, text: 'น้ำสูงสุดที่จุดต่ำลดลงอย่างน้อย 6 ซม.' },
  },
  {
    id: 'dry-by-morning',
    title: 'ระบายให้แห้งก่อนเช้า',
    brief: 'ฝนเทลงมา 120 มม./ชม. นาน 2 ชม. ตอนคลองเต็มไปแล้ว 60% ทำให้จุดต่ำเหลือน้ำไม่ถึง 5 ซม. เมื่อจบเวลา',
    hint: 'เครื่องสูบน้ำทำงานต่อหลังฝนหยุด ยิ่งวางใกล้น้ำที่ขัง ยิ่งแห้งเร็ว',
    setup: { rain: 120, duration: 2, drain: 60, canal: 60, pattern: 'early', barrier: false },
    maxTools: 3,
    goal: { kind: 'dryByEnd', cm: 5, text: 'น้ำที่จุดต่ำเหลือไม่ถึง 5 ซม. ตอนจบเวลา' },
  },
];

export const findMission = (id: string | null) => missions.find((m) => m.id === id) ?? null;

/** Whether the current settings are still the mission's storm. */
export const onMission = (m: Mission, s: SimState) =>
  (Object.keys(m.setup) as (keyof Mission['setup'])[]).every((k) => s[k] === m.setup[k]);

export interface MissionResult {
  /** Still computing. */
  pending: boolean;
  passed: boolean;
  /** The measured value and the starting point, e.g. "ลดลง 11 ซม. (64 → 53)". */
  detail: string;
}

/** Judges a finished run: `series` with the tools, `base` the same storm with none. */
export function judge(m: Mission, series: { cm: number }[], base: { cm: number }[], total: number): MissionResult {
  if (series.length < total || base.length < total) return { pending: true, passed: false, detail: '' };
  if (m.goal.kind === 'peakDrop') {
    const peak = Math.max(...series.map((p) => p.cm));
    const was = Math.max(...base.map((p) => p.cm));
    const drop = was - peak;
    return {
      pending: false,
      passed: drop >= m.goal.cm,
      detail: `ลดลง ${Math.round(drop)} ซม. (จาก ${Math.round(was)} เหลือ ${Math.round(peak)})`,
    };
  }
  const last = series[series.length - 1]?.cm ?? 0;
  const was = base[base.length - 1]?.cm ?? 0;
  return {
    pending: false,
    passed: last < m.goal.cm,
    detail: `ตอนจบเหลือ ${Math.round(last)} ซม. (ถ้าไม่ทำอะไร ${Math.round(was)} ซม.)`,
  };
}
