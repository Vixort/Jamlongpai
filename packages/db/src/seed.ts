/**
 * Starting data for a fresh database:
 * - the real events of /history, from events.ts (re-running brings them up to date);
 * - the first news (added by slug, so re-running adds only new ones): the team's own project updates,
 *   and stories about real events, each checked against the sources linked at its end.
 * - the agencies reports are forwarded to (added by name; edit them at /admin/forward?tab=agencies).
 * The markup in news text is described in apps/web/app/_lib/article.ts.
 */
import { inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { databaseUrl } from './env';
import { EVENTS } from './events';
import { agencies, hazardEvents, news } from './schema';

type NewNews = typeof news.$inferInsert;

const TEAM = 'ทีมจำลองภัย';
const OWN_PICTURE = 'ภาพจากแบบจำลองของทีมจำลองภัย';
const AI_PICTURE = 'ภาพประกอบสร้างด้วย AI โดยทีมจำลองภัย';

/** Project updates written by the team. Covers are renders from our own simulator, or an AI illustration where there is nothing to render. */
const NEWS: NewNews[] = [
  {
    slug: 'flood-sim-two-districts',
    title: 'ลองจำลองน้ำท่วมขังได้แล้ว 2 ย่านกลางกรุงเทพฯ',
    summary: 'ดินแดง – ราชเทวี และปทุมวัน – สยาม ปรับปริมาณฝนและความสามารถของท่อระบายน้ำ แล้ว==ดูว่าน้ำไหลไปขังที่ไหนก่อน==',
    body: [
      'แบบจำลองน้ำท่วมขังในเมืองเปิดให้ลองแล้ว 2 ย่าน คือ ดินแดง – ราชเทวี รอบอนุสาวรีย์ชัยฯ และปทุมวัน – สยาม ย่านการค้าใจกลางเมือง แต่ละย่านเป็นพื้นที่สี่เหลี่ยมขนาดราว 1.4 กิโลเมตร สร้างจากแผนที่ OpenStreetMap และข้อมูลอาคารของ GISTDA',
      'ผู้ใช้ปรับปริมาณฝน ระยะเวลาที่ฝนตก ความสามารถของท่อระบายน้ำ และระดับน้ำในคลองได้ แล้วกดเล่นเพื่อดูน้ำไหลตามความสูงต่ำของพื้นที่ไปรวมกันที่ต่ำ ==แตะจุดใดก็ได้ในเมืองเพื่อดูว่าน้ำลึกเท่าไร== และควรเดินไปทางไหนจึงจะถึงที่ปลอดภัย',
      'มีเครื่องมือให้ลองแก้ปัญหา เช่น วางกระสอบทราย ตั้งเครื่องสูบน้ำ หรือจำลองท่ออุดตัน พร้อมภารกิจสั้นๆ และลิงก์แชร์ที่เปิดแล้วเห็นสถานการณ์เดียวกัน',
      '==ผลที่ได้เป็นค่าประมาณเพื่อการเรียนรู้ ไม่ใช่การพยากรณ์== หากเกิดเหตุจริง โปรดติดตามประกาศจากกรมป้องกันและบรรเทาสาธารณภัย และกรุงเทพมหานคร',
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
    summary: 'สมัครด้วยชื่อผู้ใช้ อีเมล และรหัสผ่าน ดูและจัดการเครื่องที่เข้าสู่ระบบ หรือ==ลบบัญชีได้เองทุกเมื่อ==',
    body: [
      'เว็บไซต์จำลองภัยเปิดให้สมัครสมาชิกแล้ว ใช้ชื่อผู้ใช้ อีเมล และรหัสผ่าน การจำลองภัย ประวัติภัย บทเรียน และข่าวสาร==ยังเปิดให้ทุกคนใช้ได้โดยไม่ต้องสมัคร==',
      'บัญชีจะใช้กับฟีเจอร์แจ้งจุดเสี่ยงที่กำลังพัฒนา ซึ่งให้ปักหมุดจุดน้ำขังหรือจุดอันตรายใกล้บ้านบนแผนที่ และติดตามสถานะรายงานของตัวเองได้',
      'ในหน้าบัญชีของฉัน ดูได้ว่าเข้าสู่ระบบจากเครื่องไหนอยู่บ้าง ออกจากระบบทีละเครื่องได้ เปลี่ยนรหัสผ่าน หรือลบบัญชีพร้อมข้อมูลทั้งหมด ==เราเก็บข้อมูลเท่าที่จำเป็นและไม่เก็บหมายเลข IP==',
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
    summary: 'ดูน้ำท่วมบน==แผนที่แบนที่โหลดเร็วกว่า== เหมาะกับมือถือและเครื่องสเปกไม่สูง พร้อมหน้าแรกที่หาเรื่องที่สนใจได้เร็วขึ้น',
    body: [
      'หน้าจำลองน้ำท่วมมีมุมมองแผนที่ 2 มิติเพิ่มขึ้น แสดงความลึกของน้ำเป็นสีบนแผนที่แบน ==ใช้ทรัพยากรเครื่องน้อยกว่าเมือง 3 มิติ== ถ้าเครื่องแสดงภาพ 3 มิติได้ช้า ระบบจะแนะนำให้สลับมาใช้แบบนี้',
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

/** Stories about real events. Facts were checked against the linked sources on 2026-12-03. */
const STORIES: NewNews[] = [
  {
    slug: 'myanmar-quake-2568-bangkok',
    title: 'แผ่นดินไหวไกลพันกิโลเมตร ทำไมตึกในกรุงเทพฯ โยกแรง',
    summary: 'แผ่นดินไหวขนาด 7.7 อยู่ห่างออกไปราว 1,000 กิโลเมตร แต่==ดินอ่อนใต้กรุงเทพฯ ขยายการสั่น==จนตึกสูงโยกแรง',
    body: `
: วันที่ = 28 มีนาคม 2568
: เวลา = ราว 13.20 น. เวลาไทย
: ศูนย์กลาง = ใกล้มัณฑะเลย์ เมียนมา
: ขนาด = 7.7 (USGS)
: ความลึก = ราว 10 กม.

## เกิดอะไรขึ้น

วันที่ 28 มีนาคม 2568 เกิดแผ่นดินไหว^^ขนาด 7.7 ที่ความลึกราว 10 กิโลเมตร|ขนาด 7.7 ลึกราว 10 กม.^^ ใกล้เมืองมัณฑะเลย์ ประเทศเมียนมา แรงสั่นมาถึงกรุงเทพฯ ซึ่งอยู่ห่างออกไป^^ราว 1,000 กิโลเมตร^^ ผู้คนอพยพลงมาจากอาคารสูงทั่วเมือง

แผ่นดินไหวเกิดบนรอยเลื่อนสะกาย ซึ่งแผ่นดินสองฝั่งเลื่อนผ่านกันในแนวราบ

## ทำไมไกลขนาดนี้ยังสั่นแรง

ใต้กรุงเทพฯ เป็นชั้นดินเหนียวอ่อนที่เกิดจากตะกอนทะเล ==ชั้นดินนี้ขยายคลื่นแบบสั่นช้าให้แรงขึ้น|ดินอ่อนใต้เมืองขยายคลื่น==

อาคารแต่ละหลังมีจังหวะโยกของตัวเอง ตึกเตี้ยโยกเร็ว ตึกสูงโยกช้า ==จังหวะของคลื่นช้าใกล้กับจังหวะโยกของตึกสูง|ตึกสูงโยกตามจังหวะคลื่นช้า== ตึกสูงจึงแกว่งมากกว่าบ้านที่อยู่ติดพื้น

![quakeEvacuate, quakeUsar]

## อาคารที่ถล่ม

อาคารสำนักงานการตรวจเงินแผ่นดินแห่งใหม่ในเขตจตุจักรถล่มลงทั้งหลัง ==ตอนนั้นอาคารยังสร้างไม่เสร็จ|อาคารที่ถล่มยังสร้างไม่เสร็จ== มีผู้เสียชีวิตในประเทศไทย^^กว่า 100 คน^^ ส่วนใหญ่อยู่ที่ไซต์ก่อสร้างแห่งนี้

## ถ้าเกิดอีก ต้องทำอะไร

1. ++หมอบลง ป้องศีรษะ และเกาะโต๊ะที่แข็งแรงไว้|หมอบ ป้อง เกาะ++ จนกว่าจะหยุดสั่น
2. ++อยู่ห่างกระจกและของที่หล่นได้++ เช่น ตู้หนังสือหรือโคมไฟ
3. เมื่อหยุดสั่นแล้วค่อยออกจากอาคาร ++ใช้บันได ห้ามใช้ลิฟต์++
4. ++อย่าเพิ่งกลับเข้าอาคาร++ จนกว่าจะมีการตรวจโครงสร้างหรือมีประกาศจากทางการ

อยากเห็นว่าตึกแต่ละความสูงโยกต่างกันอย่างไร [ลองจำลองแผ่นดินไหวที่ย่านสยาม](/simulate/pathumwan-siam/quake)

## แหล่งข้อมูล

- [USGS: M7.7 Mandalay, Burma (Myanmar) Earthquake](https://www.usgs.gov/news/featured-story/m77-mandalay-burma-myanmar-earthquake)
- [Scientific American: สาเหตุของแผ่นดินไหว](https://scientificamerican.com/article/what-caused-the-magnitude-7-7-myanmar-and-thailand-earthquake)
- [Wikipedia: 2025 Myanmar earthquake](https://en.wikipedia.org/wiki/2025_Myanmar_earthquake)
`.trim(),
    hazard: 'quake',
    coverUrl: '/photos/quake-responders.webp',
    coverCredit: 'U.S. Air Force, SSgt. Matthew Wisher · Public domain',
    sourceName: 'USGS',
    sourceUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000pn9s/executive',
    status: 'published',
    publishedAt: new Date('2026-12-03T12:00:00+07:00'),
  },
  {
    slug: 'flood-2554-explained',
    title: 'มหาอุทกภัย 2554 น้ำท่วมเกือบครึ่งปีเกิดขึ้นได้อย่างไร',
    summary: 'น้ำท่วมกินเวลาเกือบ 6 เดือน กระทบผู้คน^^ราว 13.6 ล้านคน^^ และไหลมาถึงกรุงเทพฯ ในเดือนตุลาคม',
    body: `
: เริ่ม = 25 กรกฎาคม 2554
: สิ้นสุด = 16 มกราคม 2555
: จังหวัดที่กระทบ = 65 จังหวัด
: ความเสียหาย = ราว 1.43 ล้านล้านบาท

## น้ำมาจากไหน

ปี 2554 ฝนมาเร็วและมากกว่าปกติ ปลายเดือนกรกฎาคมพายุนกเตนทำให้ฝนตกหนักทางภาคเหนือ ==น้ำจากเหนือไหลลงมาสะสมในภาคกลางทีละจังหวัด|น้ำเหนือไหลลงมาทีละจังหวัด== ช่วงเดือนสิงหาคมและตุลาคม เขื่อนต้องระบายน้ำเพิ่มด้วย

## เมื่อน้ำถึงกรุงเทพฯ

น้ำมาถึงปากแม่น้ำเจ้าพระยาในเดือนตุลาคม ==หลายเขตทางตะวันออกที่อยู่นอกคันกั้นน้ำถูกน้ำท่วม|เขตนอกคันกั้นน้ำท่วมก่อน== รวมถึงบางส่วนของนนทบุรี ปทุมธานี ฉะเชิงเทรา และนครปฐม

![floodSandbag, floodShelter]

คันกระสอบทรายช่วยกันน้ำให้พื้นที่หนึ่ง แต่ทำให้อีกฝั่งท่วมนานขึ้น ในเดือนพฤศจิกายน ชาวบ้านบางพื้นที่จึงรื้อแนวกระสอบทรายออก

## ความเสียหาย

มีผู้ได้รับผลกระทบ^^ราว 13.6 ล้านคน|กระทบราว 13.6 ล้านคน^^ และเสียชีวิต^^ราว 800 คน^^ ธนาคารโลกประเมินความเสียหายและความสูญเสียไว้ที่^^ราว 1.43 ล้านล้านบาท|เสียหายราว 1.43 ล้านล้านบาท^^

## เตรียมตัวครั้งหน้า

- ++ดูว่าบ้านอยู่ในที่ต่ำหรือไม่|รู้ว่าบ้านอยู่ที่ต่ำไหม++ [ลองจำลองน้ำท่วมขังในเมือง](/simulate/dindaeng-ratchathewi)
- ++ติดตามประกาศจาก ปภ. และโทร 1784++ เมื่อต้องการความช่วยเหลือ

## แหล่งข้อมูล

- [ธนาคารโลก: Thai Flood 2011 Rapid Assessment](https://www.gfdrr.org/sites/default/files/publication/Thai_Flood_2011_2.pdf)
- [Wikipedia: 2011 Thailand floods](https://en.wikipedia.org/wiki/2011_Thailand_floods)
`.trim(),
    hazard: 'flood',
    coverUrl: '/photos/flood-nonthaburi.webp',
    coverCredit: 'ลิดกับเป้ · CC BY-SA 3.0',
    sourceName: 'ธนาคารโลก',
    sourceUrl: 'https://www.gfdrr.org/sites/default/files/publication/Thai_Flood_2011_2.pdf',
    status: 'published',
    publishedAt: new Date('2026-12-03T11:00:00+07:00'),
  },
  {
    slug: 'pm25-winter-mornings',
    title: 'ทำไมฝุ่นมักหนักที่สุดในช่วงเช้า',
    summary: 'เช้าหน้าหนาว ==อากาศอุ่นด้านบนกดฝุ่นไว้ใกล้พื้น== ฝุ่นจึงสะสมจนกว่าแดดจะออก',
    body: `
: ค่ามาตรฐานไทย = 37.5 µg/m³ (เฉลี่ย 24 ชั่วโมง)
: เริ่มใช้ = 1 มิถุนายน 2566
: ช่วงที่ฝุ่นสะสม = ธันวาคมถึงกุมภาพันธ์

## ฝาชีที่มองไม่เห็น

ปกติอากาศใกล้พื้นอุ่นกว่าจึงลอยขึ้นและพาฝุ่นขึ้นไปเจือจาง แต่เช้าหน้าหนาวพื้นเย็นตัวเร็ว ==อากาศอุ่นด้านบนจึงกดฝุ่นไว้ในชั้นที่เราหายใจ|อากาศอุ่นกดฝุ่นไว้ใกล้พื้น== ช่วงสายเมื่อแดดทำให้พื้นอุ่นขึ้น ค่าฝุ่นมักลดลง

![smokeHills]

## ฝุ่นมาจากไหน

- ไอเสียรถ โดยเฉพาะเครื่องยนต์ดีเซล
- การเผาในที่โล่ง ซึ่งควันลอยข้ามจังหวัดได้

## ค่าเท่าไรถึงควรระวัง

ประเทศไทยกำหนดค่าเฉลี่ย 24 ชั่วโมงไว้^^ไม่เกิน 37.5 ไมโครกรัมต่อลูกบาศก์เมตร|เกิน 37.5 เริ่มกระทบสุขภาพ^^ ถ้าเกิน 75 ควรงดกิจกรรมกลางแจ้ง

## วันที่ฝุ่นสูง ทำอะไรได้บ้าง

- ++ดูค่าฝุ่นก่อนออกจากบ้าน|เช็กค่าฝุ่นก่อนออกจากบ้าน++ ที่ [Air4Thai](https://air4thai.pcd.go.th)
- ++ใส่หน้ากาก N95 ให้แนบหน้า++
- ++ปิดหน้าต่าง และเลื่อนการวิ่งตอนเช้าออกไป++

อ่านละเอียดและลองตอบคำถามได้ใน[บทเรียนเรื่องฝุ่น PM2.5](/learn/pm25)
`.trim(),
    hazard: 'pm25',
    coverUrl: '/photos/haze-bangkok.webp',
    coverCredit: 'Chainwit · CC BY-SA 4.0',
    sourceName: 'กรมควบคุมมลพิษ',
    sourceUrl: 'https://air4thai.pcd.go.th',
    status: 'published',
    publishedAt: new Date('2026-12-03T10:00:00+07:00'),
  },
];

const AGENCIES: (typeof agencies.$inferInsert)[] = [
  { name: 'สำนักการระบายน้ำ กทม.', contact: 'Traffy Fondue หรือโทร 1555', categories: ['flood_repeat', 'drain_blocked'] },
  { name: 'สำนักการโยธา กทม.', contact: 'Traffy Fondue หรือโทร 1555', categories: ['road_damage', 'dark_spot'] },
  { name: 'การไฟฟ้านครหลวง', contact: 'โทร 1130', categories: ['low_wire'] },
  { name: 'ศูนย์รับเรื่องราวร้องทุกข์ กทม.', contact: 'โทร 1555', categories: ['other'] },
];

const client = postgres(databaseUrl(), { max: 1, prepare: false });
const db = drizzle(client);
try {
  // The four events of the first version, which the list in events.ts replaces.
  await db
    .delete(hazardEvents)
    .where(
      inArray(hazardEvents.title, [
        'มหาอุทกภัย 2554',
        'แผ่นดินไหวจากเมียนมา รับรู้ได้ทั่วกรุงเทพฯ',
        'เพลิงไหม้สถานบันเทิงย่านเอกมัย',
        'ฝุ่นเกินมาตรฐานช่วงฤดูหนาว',
      ]),
    );
  // events.ts is the only place events are edited, so running the seed again brings the table up to date.
  for (const { slug, hazard, year, startedOn, place, title, summary, ...details } of EVENTS) {
    const row = {
      hazard,
      title,
      summary,
      yearLabel: year,
      startedOn,
      placeName: place,
      sourceName: details.sources.map(([name]) => name).join(', '),
      sourceUrl: details.sources[0]?.[1],
      details,
    };
    await db
      .insert(hazardEvents)
      .values({ slug, ...row })
      .onConflictDoUpdate({ target: hazardEvents.slug, set: row });
  }
  console.log(`hazard_events: ${EVENTS.length} events up to date`);
  await db.insert(agencies).values(AGENCIES).onConflictDoNothing({ target: agencies.name });
  const added = await db
    .insert(news)
    .values([...NEWS, ...STORIES])
    .onConflictDoNothing({ target: news.slug })
    .returning({ slug: news.slug });
  console.log(`news: added ${added.length} of ${NEWS.length + STORIES.length} (the rest already exist)`);
} finally {
  await client.end();
}
