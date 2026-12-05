'use client';

import Link from 'next/link';
import { startTransition, useActionState, useId, useState } from 'react';
import { CategoryIcon } from '../../_components/reports/bits';
import { CHANNEL_IDS, CHANNELS } from '../../_lib/admin/channels';
import type { Agency, ForwardTab, forwardList } from '../../_lib/admin/forward';
import { type ForwardState, forwardReports } from '../../_lib/admin/forward-actions';
import { CATEGORIES, thaiDateTime } from '../../_lib/reports/labels';
import { card, input, primaryBtn, quietBtn, td, th } from '../ui';

type Row = Awaited<ReturnType<typeof forwardList>>[number] & { own: boolean };

/** What the team pastes into Traffy Fondue or an email; nothing in it says who reported. */
const message = (rows: Row[]) =>
  [
    `ขอแจ้งจุดเสี่ยง ${rows.length} จุด ที่ทีมจำลองภัยตรวจสอบแล้ว`,
    ...rows.map((r, i) =>
      [
        `${i + 1}. ${CATEGORIES[r.category].label}: ${r.detail}`,
        r.depthCm != null && `น้ำลึกราว ${r.depthCm} ซม.`,
        `พบเมื่อ ${thaiDateTime(r.observedAt)}${r.confirmCount ? ` มีคนยืนยันเพิ่ม ${r.confirmCount} คน` : ''}`,
        `แผนที่: https://www.google.com/maps?q=${r.geom.y.toFixed(6)},${r.geom.x.toFixed(6)}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n\n');

/** Tick reports, then record that they were sent to an agency (or that they have been fixed). */
export function ForwardBoard({
  tab,
  rows,
  agencies,
  preselect,
}: {
  tab: ForwardTab;
  rows: Row[];
  agencies: Agency[];
  preselect: string[];
}) {
  const uid = useId();
  const [state, action, pending] = useActionState<ForwardState, FormData>(forwardReports, {});
  const [picked, setPicked] = useState(preselect);
  const [agency, setAgency] = useState('');
  const [copied, setCopied] = useState<boolean | null>(null);
  const can = rows.filter((r) => !r.own);
  // Rows leave the list once recorded, so only what is still here counts.
  const chosen = can.filter((r) => picked.includes(r.id));
  const suggested = agencies.find((a) => chosen.length > 0 && chosen.every((r) => a.categories.includes(r.category)));
  const to = agency || suggested?.id || '';
  const text = message(chosen);
  const selectable = tab !== 'done';

  return (
    <div className={`grid items-start gap-5 ${selectable ? 'xl:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
      <div className={`overflow-x-auto ${card}`}>
        <table className="w-full min-w-[680px] border-collapse text-[14.5px]">
          <thead>
            <tr>
              {selectable && (
                <th className={`${th} w-12`}>
                  <input
                    type="checkbox"
                    aria-label="เลือกทั้งหมด"
                    checked={can.length > 0 && chosen.length === can.length}
                    onChange={(e) => setPicked(e.target.checked ? can.map((r) => r.id) : [])}
                    className="size-5 cursor-pointer align-middle accent-[var(--color-primary)]"
                  />
                </th>
              )}
              <th className={th}>รายงาน</th>
              <th className={th}>{tab === 'waiting' ? 'ยืนยันเมื่อ' : 'หน่วยงาน'}</th>
              <th className={th}>{tab === 'done' ? 'แก้เสร็จเมื่อ' : 'คนยืนยัน'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={chosen.includes(r) ? 'bg-primary-tint' : ''}>
                {selectable && (
                  <td className={td}>
                    <input
                      type="checkbox"
                      aria-label={`เลือก ${CATEGORIES[r.category].label} ${r.detail.slice(0, 40)}`}
                      disabled={r.own}
                      title={r.own ? 'รายงานของคุณ ให้ผู้ตรวจคนอื่นบันทึก' : undefined}
                      checked={chosen.includes(r)}
                      onChange={(e) =>
                        setPicked((xs) => (e.target.checked ? [...xs, r.id] : xs.filter((x) => x !== r.id)))
                      }
                      className="size-5 cursor-pointer align-middle accent-[var(--color-primary)] disabled:cursor-not-allowed"
                    />
                  </td>
                )}
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <CategoryIcon category={r.category} />
                    <div className="flex min-w-0 max-w-[420px] flex-col">
                      <Link href={`/admin/reports?id=${r.id}`} className="font-semibold text-ink">
                        {CATEGORIES[r.category].label}
                      </Link>
                      <span className="truncate text-[13.5px] text-ink-2">{r.detail}</span>
                    </div>
                  </div>
                </td>
                <td className={td}>
                  {tab === 'waiting' ? (
                    r.reviewedAt && thaiDateTime(r.reviewedAt)
                  ) : r.forward ? (
                    <>
                      {r.forward.agency}
                      <span className="block text-[13px] text-ink-2">
                        {CHANNELS[r.forward.channel]}
                        {r.forward.reference && ` · ${r.forward.reference}`} · {thaiDateTime(r.forward.createdAt)}
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-2">ไม่ได้บันทึก</span>
                  )}
                </td>
                <td className={td}>{tab === 'done' ? r.reviewedAt && thaiDateTime(r.reviewedAt) : r.confirmCount}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-ink-2">
                  {tab === 'waiting' ? 'ไม่มีรายงานรอส่งต่อ' : 'ยังไม่มีรายงานในขั้นนี้'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectable && (
        <form
          aria-label="บันทึกผล"
          className={`flex flex-col gap-4 p-4.5 text-[14.5px] xl:sticky xl:top-5 ${card}`}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            for (const r of chosen) fd.append('id', r.id);
            startTransition(() => action(fd));
          }}
        >
          <h2 className="font-semibold text-[17px]">
            {chosen.length ? `เลือกไว้ ${chosen.length} รายงาน` : 'เลือกรายงานจากตาราง'}
          </h2>
          {state.error && (
            <p role="alert" className="font-medium text-alert">
              {state.error}
            </p>
          )}
          {state.ok && (
            <p role="status" className="rounded-[12px] bg-primary-tint px-3.5 py-2.5 text-primary-strong">
              {state.ok}
            </p>
          )}
          {tab === 'sent' ? (
            <>
              <p className="text-ink-2">กดเมื่อหน่วยงานแจ้งกลับหรือทีมตรวจแล้วว่าแก้เสร็จ</p>
              <input type="hidden" name="intent" value="fixed" />
              <button type="submit" disabled={!chosen.length || pending} className={primaryBtn}>
                หน่วยงานแก้ไขแล้ว
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${uid}-ag`} className="font-semibold">
                  หน่วยงาน
                </label>
                <select
                  id={`${uid}-ag`}
                  name="agency"
                  value={to}
                  onChange={(e) => setAgency(e.target.value)}
                  aria-invalid={state.fields?.agency ? true : undefined}
                  className={input}
                >
                  <option value="">เลือกหน่วยงาน</option>
                  {agencies.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.id === suggested?.id ? ' (แนะนำ)' : ''}
                    </option>
                  ))}
                </select>
                {to && <p className="text-ink-2">{agencies.find((a) => a.id === to)?.contact}</p>}
                {state.fields?.agency && <p className="font-medium text-alert">{state.fields.agency}</p>}
              </div>
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 font-semibold">ส่งทาง</legend>
                <div className="grid grid-cols-2">
                  {CHANNEL_IDS.map((c) => (
                    <label key={c} className="flex min-h-9 cursor-pointer items-center gap-2.5">
                      <input
                        type="radio"
                        name="channel"
                        value={c}
                        defaultChecked={c === 'traffy'}
                        className="size-4.5 accent-[var(--color-primary)]"
                      />
                      {CHANNELS[c]}
                    </label>
                  ))}
                </div>
              </fieldset>
              {chosen.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${uid}-msg`} className="font-semibold">
                    ข้อความสำหรับส่ง
                  </label>
                  <textarea
                    id={`${uid}-msg`}
                    readOnly
                    rows={7}
                    value={text}
                    className={`${input} text-[13.5px] leading-relaxed`}
                  />
                  <button
                    type="button"
                    className={quietBtn}
                    onClick={() =>
                      navigator.clipboard.writeText(text).then(
                        () => setCopied(true),
                        () => setCopied(false),
                      )
                    }
                  >
                    คัดลอกข้อความ
                  </button>
                  <p role="status" className="text-[13px] text-ink-2">
                    {copied === true && 'คัดลอกแล้ว'}
                    {copied === false && 'คัดลอกไม่ได้ เลือกข้อความแล้วกดคัดลอกเอง'}
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${uid}-ref`} className="font-semibold">
                  เลขรับเรื่อง <span className="font-normal text-ink-2">ไม่บังคับ</span>
                </label>
                <input id={`${uid}-ref`} name="reference" maxLength={60} className={input} />
              </div>
              <button type="submit" disabled={!chosen.length || pending} className={primaryBtn}>
                บันทึกว่าส่งแล้ว
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
