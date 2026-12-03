'use client';

import { useActionState, useId } from 'react';
import { FormError } from '../../../_components/site/Field';
import { type ReportFormState, reviewReport } from '../../../_lib/reports/actions';
import { NOTE_MAX, STATUS_IDS, STATUSES, type Status } from '../../../_lib/reports/labels';

export function ReviewForm({ id, status, note }: { id: string; status: Status; note: string }) {
  const [state, action, pending] = useActionState<ReportFormState, FormData>(reviewReport, {});
  const uid = useId();
  return (
    <form action={action} className="flex flex-col gap-3 rounded-[14px] bg-paper p-4">
      <input type="hidden" name="id" value={id} />
      <FormError>{state.error}</FormError>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1.5 font-semibold text-[15px]">เปลี่ยนสถานะเป็น</legend>
        {STATUS_IDS.map((s) => (
          <label key={s} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[15px]">
            <input type="radio" name="status" value={s} defaultChecked={s === status} className="size-5" />
            {STATUSES[s].label}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-note`} className="font-semibold text-[15px]">
          ข้อความถึงผู้แจ้ง <span className="font-normal text-ink-2">(ต้องใส่เมื่อไม่พบปัญหา)</span>
        </label>
        <textarea
          id={`${uid}-note`}
          name="note"
          rows={3}
          maxLength={NOTE_MAX}
          defaultValue={state.values?.note ?? note}
          aria-invalid={state.fields?.note ? true : undefined}
          className={`w-full rounded-[12px] border bg-white px-3 py-2.5 text-[16px] outline-none focus-visible:border-primary ${
            state.fields?.note ? 'border-alert' : 'border-line'
          }`}
        />
        {state.fields?.note && <p className="font-medium text-[14px] text-alert">{state.fields.note}</p>}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-primary px-5 font-semibold text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? 'กำลังบันทึก…' : 'บันทึก'}
      </button>
      {state.ok && (
        <p role="status" className="font-medium text-[14px] text-primary-strong">
          {state.ok}
        </p>
      )}
    </form>
  );
}
