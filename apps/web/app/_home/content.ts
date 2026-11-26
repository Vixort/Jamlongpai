/** How each hazard type is labelled and coloured in lists (on dark and light backgrounds alike). */
export const hazardLook: Record<string, { kind: string; dot: string; ink: string }> = {
  flood: { kind: 'น้ำท่วม', dot: '#5AA2E0', ink: '#8EC3F0' },
  quake: { kind: 'แผ่นดินไหว', dot: '#A98BD6', ink: '#C4B1E6' },
  fire: { kind: 'ไฟไหม้อาคาร', dot: '#E2703F', ink: '#F2A57E' },
  wildfire: { kind: 'ไฟป่า', dot: '#C2622D', ink: '#E9A27A' },
  pm25: { kind: 'ฝุ่น PM2.5', dot: '#A89F92', ink: '#D6CFC4' },
  landslide: { kind: 'ดินถล่ม', dot: '#9C7A4E', ink: '#D2B48A' },
  tsunami: { kind: 'สึนามิ', dot: '#3F8FB8', ink: '#8CC4E0' },
  accident: { kind: 'อุบัติเหตุ', dot: '#D4A72C', ink: '#EBCB72' },
};
const look = (hazard: string) => hazardLook[hazard] ?? { kind: 'ภัยอื่นๆ', dot: '#A89F92', ink: '#D6CFC4' };

export type HazardEvent = {
  hazard: string;
  kind: string;
  dot: string;
  ink: string;
  year: string;
  title: string;
  desc: string;
  source: string;
};

/** Builds a list entry from the fields the database keeps. */
export function toEvent(e: {
  hazard: string;
  yearLabel: string;
  title: string;
  summary: string;
  sourceName: string;
}): HazardEvent {
  return {
    hazard: e.hazard,
    ...look(e.hazard),
    year: e.yearLabel,
    title: e.title,
    desc: e.summary,
    source: e.sourceName,
  };
}

/**
 * Real events, each with its source. The pages read them from the database (`hazard_events`); this
 * copy is what the seed started from, and is used by the search box and whenever the database
 * can't be reached.
 */
export const events: HazardEvent[] = [
  {
    hazard: 'flood',
    yearLabel: '2554',
    title: 'มหาอุทกภัย 2554',
    summary: 'น้ำเหนือไหลบ่าต่อเนื่องหลายเดือน หลายเขตทางเหนือและตะวันตกของกรุงเทพฯ ถูกน้ำท่วมขังนานหลายสัปดาห์',
    sourceName: 'GISTDA, ปภ.',
  },
  {
    hazard: 'quake',
    yearLabel: '2568',
    title: 'แผ่นดินไหวจากเมียนมา รับรู้ได้ทั่วกรุงเทพฯ',
    summary: 'อาคารสูงหลายแห่งโยกไหว และอาคารที่กำลังก่อสร้างในเขตจตุจักรถล่ม',
    sourceName: 'กรมอุตุนิยมวิทยา, USGS',
  },
  {
    hazard: 'fire',
    yearLabel: '2552',
    title: 'เพลิงไหม้สถานบันเทิงย่านเอกมัย',
    summary: 'ไฟลามเร็วในอาคารที่มีทางหนีไฟไม่พอ กลายเป็นกรณีศึกษาเรื่องมาตรฐานความปลอดภัยอาคาร',
    sourceName: 'รอตรวจสอบแหล่งข้อมูล',
  },
  {
    hazard: 'pm25',
    yearLabel: 'ทุกปี',
    title: 'ฝุ่นเกินมาตรฐานช่วงฤดูหนาว',
    summary: 'อากาศนิ่งและการเผาในที่โล่งทำให้ฝุ่นสะสม ค่ามักสูงสุดช่วงเช้า',
    sourceName: 'กรมควบคุมมลพิษ',
  },
].map(toEvent);

/** Lesson titles and reading time; the lessons themselves are not written yet. */
export const lessons: [string, string][] = [
  ['ทำไมกรุงเทพฯ น้ำท่วมง่าย ทั้งที่มีท่อระบายน้ำ', '5 นาที'],
  ['ไฟป่าลามเร็วขึ้นเมื่อขึ้นเนินจริงไหม', '4 นาที'],
  ['อยู่ตึกสูงตอนแผ่นดินไหว ควรทำอะไรก่อน', '6 นาที'],
];
