'use client';

import Link from 'next/link';
import { startTransition, useActionState, useId, useState } from 'react';
import { FormError } from '../../_components/site/Field';
import { type DecideState, decideReport } from '../../_lib/admin/actions';
import { CHECKLIST, NOTE_MAX, type Status } from '../../_lib/reports/labels';

const btn =
  'flex min-h-[46px] cursor-pointer items-center justify-center rounded-full px-4 font-semibold text-[15px] disabled:cursor-not-allowed disabled:opacity-45';
const quiet = `${btn} border border-line bg-white text-ink hover:bg-paper text-[14px]`;

/**
 * The right-hand panel: checklist, notes and the decision buttons that fit the report's status.
 * The buttons submit the same form with their own `decision` value.
 */
export function DecisionForm({
  id,
  status,
  mergedInto,
  back,
  note,
  internal,
  needsTwo,
  verifiedBy,
  verifiedByMe,
  own,
}: {
  id: string;
  status: Status;
  mergedInto: string | null;
  back: string;
  note: string;
  internal: string;
  needsTwo: boolean;
  /** Moderators who already pressed "verify" (for the two-reviewer rule). */
  verifiedBy: string[];
  verifiedByMe: boolean;
  own: boolean;
}) {
  const uid = useId();
  const [state, action, pending] = useActionState<DecideState, FormData>(decideReport, {});
  const [checked, setChecked] = useState<string[]>([]);
  const all = checked.length === CHECKLIST.length;
  const open = status === 'pending' || status === 'needs_info';

  if (own)
    return (
      <p className="rounded-[12px] bg-[#FCE9C8] px-4 py-3 text-[#7A4D0B] text-[15px]">
        รายงานนี้เป็นของคุณ ให้ผู้ตรวจคนอื่นตรวจ
      </p>
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        // Sent by hand so React doesn't clear the notes when the server asks for a fix; the button
        // that was pressed carries the decision.
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <FormError>{state.error}</FormError>
      {state.ok && (
        <p
          role="status"
          className="rounded-[12px] bg-primary-tint px-4 py-3 font-medium text-[15px] text-primary-strong"
        >
          {state.ok}
        </p>
      )}

      {open && (
        <fieldset
          className="flex flex-col gap-1.5"
          aria-describedby={state.fields?.checklist ? `${uid}-ck` : undefined}
        >
          <legend className="mb-1.5 font-semibold text-[17px]">ตรวจก่อนยืนยัน</legend>
          <p className="-mt-1 mb-1 text-[13.5px] text-ink-2">ติ๊กให้ครบก่อนกดยืนยัน</p>
          {CHECKLIST.map((c) => (
            <label key={c.id} className="flex min-h-10 cursor-pointer items-start gap-2.5 text-[14.5px] leading-snug">
              <input
                type="checkbox"
                name="check"
                value={c.id}
                checked={checked.includes(c.id)}
                onChange={(e) => setChecked((xs) => (e.target.checked ? [...xs, c.id] : xs.filter((x) => x !== c.id)))}
                className="mt-0.5 size-5 flex-none accent-[var(--color-primary)]"
              />
              {c.label}
            </label>
          ))}
          {state.fields?.checklist && (
            <p id={`${uid}-ck`} className="font-medium text-[14px] text-alert">
              {state.fields.checklist}
            </p>
          )}
        </fieldset>
      )}

      {open && needsTwo && (
        <p className="flex gap-2.5 rounded-[12px] bg-[#E3ECF7] px-3.5 py-2.5 text-[#1F4F86] text-[13.5px] leading-relaxed">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="mt-0.5 size-[18px] flex-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8h.01M11 12h1v5h1" />
          </svg>
          <span>
            ผู้แจ้งเป็นบัญชีใหม่หรือแจ้งถี่ผิดปกติ ต้องมีผู้ตรวจ 2 คนยืนยัน ·{' '}
            {verifiedBy.length ? `ยืนยันแล้ว 1/2 โดย @${verifiedBy[0]}` : 'ยังไม่มีใครยืนยัน'}
          </span>
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-note`} className="font-semibold text-[14.5px]">
          ข้อความถึงผู้แจ้ง
        </label>
        <textarea
          id={`${uid}-note`}
          name="note"
          rows={3}
          maxLength={NOTE_MAX}
          defaultValue={note}
          placeholder="จำเป็นเมื่อขอข้อมูลเพิ่ม ไม่พบปัญหา หรือแจ้งเท็จ"
          aria-invalid={state.fields?.note ? true : undefined}
          className={`w-full rounded-[12px] border bg-white px-3 py-2.5 text-[14.5px] outline-none focus-visible:border-primary ${
            state.fields?.note ? 'border-alert' : 'border-line'
          }`}
        />
        {state.fields?.note && <p className="font-medium text-[14px] text-alert">{state.fields.note}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-internal`} className="font-semibold text-[14.5px]">
          โน้ตภายในทีม <span className="font-normal text-ink-2">ผู้แจ้งไม่เห็น</span>
        </label>
        <textarea
          id={`${uid}-internal`}
          name="internal"
          rows={2}
          defaultValue={internal}
          placeholder="เช่น โทรถามสำนักงานเขตแล้ว"
          className="w-full rounded-[12px] border border-line bg-white px-3 py-2.5 text-[14.5px] outline-none focus-visible:border-primary"
        />
      </div>

      <div className="flex flex-col gap-2">
        {open && (
          <>
            <button
              type="submit"
              name="decision"
              value="verified"
              disabled={pending || !all || verifiedByMe}
              className={`${btn} bg-primary text-white hover:bg-primary-strong`}
            >
              {verifiedByMe ? 'คุณยืนยันแล้ว รอผู้ตรวจอีกคน' : 'ยืนยันว่าเสี่ยงจริง'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="submit" name="decision" value="needs_info" disabled={pending} className={quiet}>
                ขอข้อมูลเพิ่ม
              </button>
              <button type="submit" name="decision" value="rejected" disabled={pending} className={quiet}>
                ไม่พบปัญหา
              </button>
            </div>
            <button
              type="submit"
              name="decision"
              value="spam"
              disabled={pending}
              className={`${btn} border border-alert bg-white text-[#B3391F] text-[14px] hover:bg-alert-tint`}
            >
              แจ้งเท็จ · ให้คำเตือนผู้แจ้ง
            </button>
          </>
        )}
        {status === 'verified' && (
          <>
            <Link
              href={`/admin/forward?ids=${id}`}
              className={`${btn} bg-primary text-white no-underline hover:bg-primary-strong`}
            >
              ส่งต่อหน่วยงาน
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <button type="submit" name="decision" value="resolved" disabled={pending} className={quiet}>
                แก้ไขแล้ว
              </button>
              <button type="submit" name="decision" value="rejected" disabled={pending} className={quiet}>
                ไม่พบปัญหา
              </button>
            </div>
          </>
        )}
        {status === 'forwarded' && (
          <button
            type="submit"
            name="decision"
            value="resolved"
            disabled={pending}
            className={`${btn} bg-primary text-white hover:bg-primary-strong`}
          >
            หน่วยงานแก้ไขแล้ว
          </button>
        )}
        {status === 'merged' && mergedInto && (
          <Link href={`/admin/reports?id=${mergedInto}`} className={`${quiet} no-underline`}>
            เปิดรายงานหลัก
          </Link>
        )}
        {(status === 'resolved' || status === 'rejected' || status === 'spam' || status === 'merged') && (
          <button type="submit" name="decision" value="pending" disabled={pending} className={quiet}>
            เปิดตรวจใหม่{status === 'spam' ? ' (คืนคำเตือนให้ผู้แจ้ง)' : ''}
          </button>
        )}
        <p className="text-center text-[12.5px] text-ink-2">ทุกการตัดสินถูกบันทึกพร้อมชื่อผู้ตรวจ</p>
      </div>
    </form>
  );
}
