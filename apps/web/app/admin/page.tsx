import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { CategoryIcon } from '../_components/reports/bits';
import { requireRole } from '../_lib/admin/access';
import { closeStaleInfo } from '../_lib/admin/actions';
import { overview, waited } from '../_lib/admin/queries';
import { CATEGORIES, INFO_DAYS, isModerator, reviewScope } from '../_lib/reports/labels';
import { isAdmin, isEditor, isStaff } from '../_lib/roles';
import { quietBtn } from './ui';

export const dynamic = 'force-dynamic';

const today = () =>
  new Date().toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Bangkok',
  });
const clock = (d: Date) =>
  d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
const isToday = (d: Date) =>
  d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }) ===
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

function Stat({
  href,
  label,
  value,
  note,
  warn,
}: {
  href?: string;
  label: string;
  value: number;
  note: string;
  warn?: boolean;
}) {
  const body = (
    <>
      <span className="text-[14px] text-ink-2">{label}</span>
      <span className="font-mono text-[36px] leading-tight">{value}</span>
      <span className={`text-[13.5px] ${warn ? 'text-[#9A3412]' : 'text-ink-2'}`}>{note}</span>
    </>
  );
  const cls = 'flex flex-col gap-1.5 rounded-2xl border border-line bg-surface px-5 py-4 text-ink no-underline';
  return href ? (
    <Link href={href} className={`${cls} hover:border-ink-2`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Todo({
  href,
  icon,
  title,
  body,
  tag,
  tone,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  body: string;
  tag: string;
  tone: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3.5 border-[#ECE4D6] border-b px-1.5 py-3 text-ink no-underline hover:bg-paper"
      >
        <span aria-hidden="true" className="flex size-10 flex-none items-center justify-center rounded-[10px] bg-paper">
          {icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="truncate font-semibold text-[15px]">{title}</b>
          <span className="text-[13.5px] text-ink-2">{body}</span>
        </span>
        <span className={`flex-none rounded-full px-2.5 py-0.5 font-semibold text-[12.5px] ${tone}`}>{tag}</span>
      </Link>
    </li>
  );
}

const short = (s: string) => (s.length > 34 ? `${s.slice(0, 34)}…` : s);

export default async function Page() {
  const me = await requireRole('/admin', isStaff);
  if (!isModerator(me.role)) redirect('/admin/news');
  const writes = isEditor(me.role);
  const o = await overview(reviewScope(me), isAdmin(me.role) ? null : 'report');
  const verifiedNote = o.verifiedByCat.length
    ? o.verifiedByCat.map((v) => `${CATEGORIES[v.category].short} ${v.n}`).join(' · ')
    : 'ยังไม่มี';
  const todos: ReactNode[] = [
    ...o.urgent.map((r) => (
      <Todo
        key={`u-${r.id}`}
        href={`/admin/reports?id=${r.id}`}
        icon={<CategoryIcon category={r.category} />}
        title={`${CATEGORIES[r.category].label} · ${short(r.detail)}`}
        body={`อันตรายต่อชีวิต · มีคนยืนยัน ${r.confirmCount} คน · รอ ${waited(r.createdAt)}`}
        tag="ด่วน"
        tone="bg-alert-tint text-[#9A2B16]"
      />
    )),
    ...(o.oldestPending && !o.urgent.some((u) => u.id === o.oldestPending?.id)
      ? [
          <Todo
            key="oldest"
            href={`/admin/reports?id=${o.oldestPending.id}&sort=oldest`}
            icon={<CategoryIcon category={o.oldestPending.category} />}
            title={`${CATEGORIES[o.oldestPending.category].label} · ${short(o.oldestPending.detail)}`}
            body={`รอนานสุดในคิว · ${waited(o.oldestPending.createdAt)}`}
            tag="รอนาน"
            tone="bg-[#FCE9C8] text-[#7A4D0B]"
          />,
        ]
      : []),
    ...o.burst.map((b) => (
      <Todo
        key={`b-${b.userId}`}
        href="/admin/reports?sort=newest"
        icon={
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#5F5A52"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M12 3 2 20h20L12 3ZM12 10v4M12 17h.01" />
          </svg>
        }
        title={`@${b.username} ส่ง ${b.n} รายงานในชั่วโมงเดียว`}
        body={`บัญชีอายุ ${waited(b.userCreatedAt)} · ตรวจรายงานของบัญชีนี้ให้ละเอียด`}
        tag="น่าสงสัย"
        tone="bg-[#ECE4D6] text-[#5F5A52]"
      />
    )),
    ...(writes ? o.noCredit : []).map((n) => (
      <Todo
        key={`n-${n.id}`}
        href={`/admin/news/${n.id}`}
        icon={
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0F5C55"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5ZM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4" />
          </svg>
        }
        title={`ร่างข่าว “${short(n.title)}” ยังไม่มีเครดิตรูป`}
        body="เผยแพร่ไม่ได้จนกว่าจะใส่ผู้ถ่ายและสัญญาอนุญาต"
        tag="ข่าว"
        tone="bg-[#E3ECF7] text-[#1F4F86]"
      />
    )),
  ];

  return (
    <div className="flex flex-col gap-6 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-[30px]">ภาพรวมวันนี้</h1>
          <p className="text-[15px] text-ink-2">{today()} · ทุกรายงานต้องผ่านผู้ตรวจก่อนขึ้นแผนที่</p>
        </div>
        <Link
          href="/admin/reports"
          className="flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-[15px] text-white no-underline hover:bg-primary-strong"
        >
          เริ่มตรวจรายงาน
        </Link>
      </div>

      <section aria-label="ตัวเลขสำคัญ" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat
          href="/admin/reports"
          label="รอตรวจ"
          value={o.counts.pending}
          note={o.oldestPendingAt ? `รอนานสุด ${waited(o.oldestPendingAt)}` : 'ไม่มีงานค้าง'}
          warn={Boolean(o.oldestPendingAt && Date.now() - o.oldestPendingAt.getTime() > 24 * 3600 * 1000)}
        />
        <Stat
          href="/admin/reports?tab=needs_info"
          label="รอผู้แจ้งส่งข้อมูลเพิ่ม"
          value={o.counts.needs_info}
          note="ผู้แจ้งแก้แล้วจะกลับมารอตรวจ"
        />
        <Stat href="/admin/forward" label="ยืนยันแล้ว รอส่งต่อหน่วยงาน" value={o.counts.verified} note={verifiedNote} />
        {writes ? (
          <Stat
            href="/admin/news?tab=draft"
            label="ข่าวฉบับร่าง"
            value={o.drafts}
            note={o.scheduled ? `ตั้งเวลาเผยแพร่ ${o.scheduled} ข่าว` : 'ไม่มีข่าวที่ตั้งเวลาไว้'}
          />
        ) : (
          <Stat
            href="/admin/forward?tab=sent"
            label="ส่งต่อแล้ว รอแก้ไข"
            value={o.counts.forwarded}
            note="บันทึกเมื่อหน่วยงานแก้เสร็จ"
          />
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-labelledby="todo" className="flex flex-col rounded-2xl border border-line bg-surface px-5 py-4">
          <div className="mb-1 flex items-baseline justify-between">
            <h2 id="todo" className="font-semibold text-[19px]">
              ควรดูก่อน
            </h2>
            <span className="text-[13.5px] text-ink-2">เรียงตามความเร่งด่วน</span>
          </div>
          {o.stale > 0 && (
            <form
              action={closeStaleInfo}
              className="my-2 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-paper px-3.5 py-2.5"
            >
              <span className="text-[14px]">
                {o.stale} รายงานรอข้อมูลเพิ่มเกิน {INFO_DAYS} วันแล้ว
              </span>
              <button type="submit" className={quietBtn}>
                ปิดเรื่องและแจ้งผู้แจ้ง
              </button>
            </form>
          )}
          {todos.length ? (
            <ul className="flex flex-col">{todos}</ul>
          ) : (
            <p className="py-6 text-ink-2">ไม่มีเรื่องด่วน งานในคิวเรียบร้อยดี</p>
          )}
        </section>

        <section
          aria-labelledby="log"
          className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4"
        >
          <div className="flex items-baseline justify-between">
            <h2 id="log" className="font-semibold text-[19px]">
              งานล่าสุดของทีม
            </h2>
            <Link href="/admin/log" className="font-semibold text-[14px]">
              ดูทั้งหมด
            </Link>
          </div>
          {o.log.length ? (
            <ol className="flex flex-col gap-3 text-[14px] leading-relaxed">
              {o.log.map((l) => (
                <li key={l.id} className="flex gap-3">
                  <span className="w-14 flex-none font-mono text-ink-2">
                    {isToday(l.createdAt) ? clock(l.createdAt) : 'ก่อนหน้า'}
                  </span>
                  <span>
                    <b className="font-semibold">@{l.actor ?? 'บัญชีที่ลบแล้ว'}</b> {l.summary}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-ink-2">ยังไม่มีการทำงานที่บันทึกไว้</p>
          )}
        </section>
      </div>
    </div>
  );
}
