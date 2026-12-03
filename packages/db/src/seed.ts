/**
 * Starting data for a fresh database:
 * - the real events shown on the home page, each with its source (only into an empty table);
 * - the team's own project updates as the first news (added by slug, so re-running adds only new ones).
 * News about hazards themselves must be real and sourced; it is written by the team in the admin
 * pages (N1), not seeded.
 */
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { databaseUrl } from './env';
import { hazardEvents, news } from './schema';

type NewEvent = typeof hazardEvents.$inferInsert;
type NewNews = typeof news.$inferInsert;

const EVENTS: NewEvent[] = [
  {
    hazard: 'flood',
    yearLabel: '2554',
    title: 'มหาอุทกภัย 2554',
    summary: 'น้ำเหนือไหลบ่าต่อเนื่องหลายเดือน หลายเขตทางเหนือและตะวันตกของกรุงเทพฯ ถูกน้ำท่วมขังนานหลายสัปดาห์',
    placeName: 'กรุงเทพฯ และภาคกลาง',
    sourceName: 'GISTDA, ปภ.',
  },
  {
    hazard: 'quake',
    yearLabel: '2568',
    startedOn: '2025-03-28',
    title: 'แผ่นดินไหวจากเมียนมา รับรู้ได้ทั่วกรุงเทพฯ',
    summary: 'อาคารสูงหลายแห่งโยกไหว และอาคารที่กำลังก่อสร้างในเขตจตุจักรถล่ม',
    placeName: 'กรุงเทพฯ',
    sourceName: 'กรมอุตุนิยมวิทยา, USGS',
  },
  {
    hazard: 'fire',
    yearLabel: '2552',
    startedOn: '2009-01-01',
    title: 'เพลิงไหม้สถานบันเทิงย่านเอกมัย',
    summary: 'ไฟลามเร็วในอาคารที่มีทางหนีไฟไม่พอ กลายเป็นกรณีศึกษาเรื่องมาตรฐานความปลอดภัยอาคาร',
    placeName: 'เอกมัย กรุงเทพฯ',
    // Same as the home page: the source still has to be confirmed before launch.
    sourceName: 'รอตรวจสอบแหล่งข้อมูล',
  },
  {
    hazard: 'pm25',
    yearLabel: 'ทุกปี',
    title: 'ฝุ่นเกินมาตรฐานช่วงฤดูหนาว',
    summary: 'อากาศนิ่งและการเผาในที่โล่งทำให้ฝุ่นสะสม ค่ามักสูงสุดช่วงเช้า',
    placeName: 'กรุงเทพฯ และปริมณฑล',
    sourceName: 'กรมควบคุมมลพิษ',
  },
];

const TEAM = 'ทีมจำลองภัย';
const OWN_PICTURE = 'ภาพจากแบบจำลองของทีมจำลองภัย';
const AI_PICTURE = 'ภาพประกอบสร้างด้วย AI โดยทีมจำลองภัย';

/** Project updates written by the team. Covers are renders from our own simulator, or an AI illustration where there is nothing to render. */
const NEWS: NewNews[] = [
  {
    slug: 'flood-sim-two-districts',
    title: 'ลองจำลองน้ำท่วมขังได้แล้ว 2 ย่านกลางกรุงเทพฯ',
    summary: 'ดินแดง – ราชเทวี และปทุมวัน – สยาม ปรับปริมาณฝนและความสามารถของท่อระบายน้ำ แล้วดูว่าน้ำไหลไปขังที่ไหนก่อน',
    body: [
      'แบบจำลองน้ำท่วมขังในเมืองเปิดให้ลองแล้ว 2 ย่าน คือ ดินแดง – ราชเทวี รอบอนุสาวรีย์ชัยฯ และปทุมวัน – สยาม ย่านการค้าใจกลางเมือง แต่ละย่านเป็นพื้นที่สี่เหลี่ยมขนาดราว 1.4 กิโลเมตร สร้างจากแผนที่ OpenStreetMap และข้อมูลอาคารของ GISTDA',
      'ผู้ใช้ปรับปริมาณฝน ระยะเวลาที่ฝนตก ความสามารถของท่อระบายน้ำ และระดับน้ำในคลองได้ แล้วกดเล่นเพื่อดูน้ำไหลตามความสูงต่ำของพื้นที่ไปรวมกันที่ต่ำ แตะจุดใดก็ได้ในเมืองเพื่อดูว่าน้ำลึกเท่าไร และควรเดินไปทางไหนจึงจะถึงที่ปลอดภัย',
      'มีเครื่องมือให้ลองแก้ปัญหา เช่น วางกระสอบทราย ตั้งเครื่องสูบน้ำ หรือจำลองท่ออุดตัน พร้อมภารกิจสั้นๆ และลิงก์แชร์ที่เปิดแล้วเห็นสถานการณ์เดียวกัน',
      'ผลที่ได้เป็นค่าประมาณเพื่อการเรียนรู้ ไม่ใช่การพยากรณ์ หากเกิดเหตุจริง โปรดติดตามประกาศจากกรมป้องกันและบรรเทาสาธารณภัย และกรุงเทพมหานคร',
    ].join('\n\n'),
    hazard: 'flood',
    coverUrl: '/home/sim-dindaeng.webp',
    coverCredit: OWN_PICTURE,
    sourceName: TEAM,
    status: 'published',
    publishedAt: new Date('2026-11-21T10:00:00+07:00'),
  },
  {
    slug: 'accounts-open',
    title: 'สมัครสมาชิกได้แล้ว เตรียมพร้อมสำหรับการแจ้งจุดเสี่ยง',
    summary: 'สมัครด้วยชื่อผู้ใช้ อีเมล และรหัสผ่าน ดูและจัดการเครื่องที่เข้าสู่ระบบ หรือลบบัญชีได้เองทุกเมื่อ',
    body: [
      'เว็บไซต์จำลองภัยเปิดให้สมัครสมาชิกแล้ว ใช้ชื่อผู้ใช้ อีเมล และรหัสผ่าน การจำลองภัย ประวัติภัย บทเรียน และข่าวสารยังเปิดให้ทุกคนใช้ได้โดยไม่ต้องสมัคร',
      'บัญชีจะใช้กับฟีเจอร์แจ้งจุดเสี่ยงที่กำลังพัฒนา ซึ่งให้ปักหมุดจุดน้ำขังหรือจุดอันตรายใกล้บ้านบนแผนที่ และติดตามสถานะรายงานของตัวเองได้',
      'ในหน้าบัญชีของฉัน ดูได้ว่าเข้าสู่ระบบจากเครื่องไหนอยู่บ้าง ออกจากระบบทีละเครื่องได้ เปลี่ยนรหัสผ่าน หรือลบบัญชีพร้อมข้อมูลทั้งหมด เราเก็บข้อมูลเท่าที่จำเป็นและไม่เก็บหมายเลข IP',
    ].join('\n\n'),
    coverUrl: '/news/accounts-open.webp',
    coverCredit: AI_PICTURE,
    sourceName: TEAM,
    status: 'published',
    publishedAt: new Date('2026-11-25T10:00:00+07:00'),
  },
  {
    slug: 'map-2d-and-new-home',
    title: 'แผนที่ 2 มิติสำหรับมือถือ และหน้าแรกแบบใหม่',
    summary: 'ดูน้ำท่วมบนแผนที่แบนที่โหลดเร็วกว่า เหมาะกับมือถือและเครื่องสเปกไม่สูง พร้อมหน้าแรกที่หาเรื่องที่สนใจได้เร็วขึ้น',
    body: [
      'หน้าจำลองน้ำท่วมมีมุมมองแผนที่ 2 มิติเพิ่มขึ้น แสดงความลึกของน้ำเป็นสีบนแผนที่แบน ใช้ทรัพยากรเครื่องน้อยกว่าเมือง 3 มิติ ถ้าเครื่องแสดงภาพ 3 มิติได้ช้า ระบบจะแนะนำให้สลับมาใช้แบบนี้',
      'หน้าแรกจัดใหม่ให้อ่านง่ายขึ้น มีเรื่องเด่นแบบสไลด์ ทางลัดไปแต่ละภัย และแถวการ์ดพื้นที่ ภัย เหตุการณ์จริง บทเรียน และข่าวล่าสุด ส่วนบนสุดของทุกหน้ามีช่องค้นหาพื้นที่ ภัย และบทเรียน',
    ].join('\n\n'),
    hazard: 'flood',
    coverUrl: '/home/sim-siam-2d.webp',
    coverCredit: OWN_PICTURE,
    sourceName: TEAM,
    status: 'published',
    publishedAt: new Date('2026-11-26T08:00:00+07:00'),
  },
];

const client = postgres(databaseUrl(), { max: 1 });
const db = drizzle(client);
try {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(hazardEvents);
  if ((row?.n ?? 0) > 0) {
    console.log(`hazard_events already has ${row?.n} rows; nothing added`);
  } else {
    await db.insert(hazardEvents).values(EVENTS);
    console.log(`hazard_events: added ${EVENTS.length} events`);
  }
  const added = await db
    .insert(news)
    .values(NEWS)
    .onConflictDoNothing({ target: news.slug })
    .returning({ slug: news.slug });
  console.log(`news: added ${added.length} of ${NEWS.length} (the rest already exist)`);
} finally {
  await client.end();
}
