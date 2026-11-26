'use client';

import { useState } from 'react';

type Verdict = 'good' | 'ok' | 'bad';

interface Q {
  id: string;
  text: string;
  choices: { label: string; verdict: Verdict; why: string }[];
}

const QUESTIONS: Q[] = [
  {
    id: 'mask',
    text: 'คุณต้องออกไปขึ้นรถเมล์และเดินอีกสิบนาที ใส่หน้ากากแบบไหน',
    choices: [
      {
        label: 'หน้ากาก N95 กดลวดให้แนบสันจมูก ไม่มีช่องลมข้างแก้ม',
        verdict: 'good',
        why: 'N95 กรองอนุภาคเล็กได้อย่างน้อย 95% แต่จะได้ผลก็ต่อเมื่อแนบหน้า ลองหายใจออกแรงๆ ถ้ารู้สึกลมออกข้างๆ ให้ปรับใหม่',
      },
      {
        label: 'หน้ากากอนามัยทางการแพทย์',
        verdict: 'ok',
        why: 'ดีกว่าไม่ใส่ แต่ขอบหน้ากากหลวม อากาศส่วนใหญ่จึงไหลผ่านช่องข้างๆ แทนที่จะผ่านแผ่นกรอง',
      },
      {
        label: 'หน้ากากผ้า',
        verdict: 'bad',
        why: 'เนื้อผ้าทั่วไปกรองฝุ่นขนาดเล็กกว่า 2.5 ไมครอนได้น้อยมาก',
      },
      {
        label: 'ไม่ใส่ เพราะอยู่ข้างนอกแค่ไม่นาน',
        verdict: 'bad',
        why: 'ฝุ่นเข้าปอดทุกลมหายใจ ช่วงเดินและรอรถริมถนนเป็นช่วงที่ค่าฝุ่นสูงที่สุดของวัน',
      },
    ],
  },
  {
    id: 'home',
    text: 'กลับถึงบ้านตอนเย็น ห้องอบอ้าว จะทำอย่างไรกับหน้าต่าง',
    choices: [
      {
        label: 'ปิดหน้าต่างและประตู ใช้พัดลมหรือแอร์แทน',
        verdict: 'good',
        why: 'วันที่ค่าฝุ่นข้างนอกสูง การปิดบ้านช่วยกันฝุ่นจากข้างนอกได้มาก โดยเฉพาะบ้านที่ติดถนน',
      },
      {
        label: 'เปิดหน้าต่างให้ลมพัดฝุ่นออกไป',
        verdict: 'bad',
        why: 'วันฝุ่นสูง อากาศข้างนอกมีฝุ่นมากกว่าในบ้าน การเปิดหน้าต่างจึงเท่ากับพาฝุ่นเข้ามา ให้เปิดระบายอากาศในวันที่ค่าฝุ่นต่ำแทน',
      },
      {
        label: 'เปิดหน้าต่างแล้วฉีดน้ำที่มุ้งลวด',
        verdict: 'bad',
        why: 'ละอองน้ำจับฝุ่นเล็กขนาดนี้ได้น้อยมาก และทำให้ห้องชื้น',
      },
    ],
  },
  {
    id: 'clean',
    text: 'ในห้องนอนมีลูกเล็กและคุณยาย จะลดฝุ่นในห้องอย่างไร',
    choices: [
      {
        label: 'เปิดเครื่องฟอกอากาศที่มีแผ่นกรอง HEPA ขนาดเหมาะกับห้อง ปิดประตูห้องไว้',
        verdict: 'good',
        why: 'แผ่นกรอง HEPA ดักอนุภาคเล็กได้ดี เครื่องควรมีกำลังพอกับขนาดห้อง และต้องปิดห้องไว้ฝุ่นใหม่จึงไม่เข้ามาแทน',
      },
      {
        label: 'ถ้าไม่มีเครื่องฟอก ใช้พัดลมติดแผ่นกรองอากาศแบบทำเอง',
        verdict: 'ok',
        why: 'ช่วยลดฝุ่นในห้องเล็กที่ปิดมิดชิดได้จริง แต่แผ่นกรองต้องเป็นชนิดที่กรองฝุ่นละเอียดได้ และต้องเปลี่ยนเมื่อสกปรก',
      },
      {
        label: 'จุดธูปหรือเทียนหอมเพื่อกลบกลิ่นควัน',
        verdict: 'bad',
        why: 'ธูปและเทียนเป็นแหล่ง PM2.5 ในบ้านเอง ทำให้ค่าฝุ่นในห้องสูงขึ้นอีก',
      },
    ],
  },
  {
    id: 'run',
    text: 'คุณวิ่งตอนเช้าเป็นประจำ วันนี้จะทำอย่างไร',
    choices: [
      {
        label: 'ออกกำลังกายในร่ม หรือเลื่อนไปวันที่ค่าฝุ่นลดลง',
        verdict: 'good',
        why: 'ตอนออกกำลังกายเราหายใจลึกและเร็วกว่าปกติหลายเท่า ฝุ่นจึงเข้าปอดมากขึ้นตาม',
      },
      {
        label: 'วิ่งข้างนอกตามเดิม แต่ใส่ N95',
        verdict: 'bad',
        why: 'หายใจแรงๆ ผ่าน N95 ทำให้เหนื่อยเร็วและหน้ากากมักรั่วตามขอบ ไม่ควรออกแรงหนักกลางแจ้งในวันที่ค่าฝุ่นสูง',
      },
      {
        label: 'วิ่งตามปกติ เพราะร่างกายแข็งแรงดี',
        verdict: 'bad',
        why: 'ฝุ่นมีผลต่อทุกคน แม้คนที่แข็งแรงก็อาจแสบตา ไอ หรือหายใจไม่อิ่ม และผลระยะยาวสะสมโดยไม่รู้ตัว',
      },
    ],
  },
];

const TAG: Record<Verdict, { text: string; cls: string }> = {
  good: { text: 'ทำได้ดี', cls: 'bg-primary-tint text-primary-strong' },
  ok: { text: 'พอช่วยได้', cls: 'bg-[#FDF1DC] text-[#7A4B0B]' },
  bad: { text: 'ไม่ค่อยช่วย', cls: 'bg-alert-tint text-alert' },
};

/** A short what-would-you-do on a red-level PM2.5 day; each answer says why. */
export function Pm25Check() {
  const [picked, setPicked] = useState<Record<string, number>>({});
  const done = QUESTIONS.every((q) => picked[q.id] !== undefined);
  const good = QUESTIONS.filter((q) => q.choices[picked[q.id] ?? -1]?.verdict === 'good').length;

  return (
    <div className="flex flex-col gap-5">
      {QUESTIONS.map((q, qi) => {
        const at = picked[q.id];
        const c = at === undefined ? undefined : q.choices[at];
        return (
          <fieldset key={q.id} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-5">
            <legend className="sr-only">{q.text}</legend>
            <p aria-hidden="true" className="font-semibold text-[17px]">
              {qi + 1}. {q.text}
            </p>
            {q.choices.map((ch, i) => (
              <label
                key={ch.label}
                className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-2 p-3 text-[15px] leading-[1.5] ${at === i ? 'border-primary bg-primary-tint' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
              >
                <input
                  type="radio"
                  name={q.id}
                  checked={at === i}
                  onChange={() => setPicked((p) => ({ ...p, [q.id]: i }))}
                  className="mt-1 accent-[var(--jlp-primary)]"
                />
                {ch.label}
              </label>
            ))}
            {c && (
              <p aria-live="polite" className="flex flex-col gap-1.5 pt-1 text-[15px] leading-[1.6]">
                <span
                  className={`self-start rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${TAG[c.verdict].cls}`}
                >
                  {TAG[c.verdict].text}
                </span>
                {c.why}
              </p>
            )}
          </fieldset>
        );
      })}
      {done && (
        <p role="status" className="rounded-2xl bg-primary-tint p-5 font-semibold text-[17px] text-primary-strong">
          คุณเลือกวิธีที่ได้ผลที่สุด {good} จาก {QUESTIONS.length} ข้อ
          {good === QUESTIONS.length ? ' ครบทุกข้อ' : ' ลองกลับไปอ่านเหตุผลของข้อที่เหลือ'}
        </p>
      )}
    </div>
  );
}
